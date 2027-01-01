import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const woodRoot = fileURLToPath(new URL('../../', import.meta.url));

export interface RunWoodyOptions {
  stdin?: string | Uint8Array;
  timeoutMs?: number;
  binary?: string;
}

export interface RunWoodyResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export function woodyBinary(binary?: string): string {
  const path = resolve(binary ?? process.env.WOOD_WOODY_BINARY ?? resolve(woodRoot, 'target/woody'));
  if (!existsSync(path)) {
    throw new Error('Missing Woody executable: ' + path + '. Run just build-woody or set WOOD_WOODY_BINARY.');
  }
  return path;
}

// Tests are offline, deterministic and credential-free. Do not propagate
// process environment secrets or invoke a shell. The executable is explicit;
// child arguments are always individual strings.
export async function runWoody(
  args: readonly string[],
  options: RunWoodyOptions = {},
): Promise<RunWoodyResult> {
  const executable = woodyBinary(options.binary);
  const timeoutMs = options.timeoutMs ?? 30_000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) throw new Error('timeoutMs must be a positive integer');
  const outputLimit = 32 * 1024 * 1024;
  return new Promise((resolveResult, reject) => {
    const child = spawn(executable, [...args], {
      cwd: woodRoot,
      env: { LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8', TZ: 'UTC' },
      shell: false,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let failure: Error | undefined;

    const stop = (error: Error) => {
      failure ??= error;
      child.kill('SIGKILL');
    };
    const timer = setTimeout(() => stop(new Error('Woody timed out after ' + timeoutMs + ' ms')), timeoutMs);
    child.stdout.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > outputLimit) stop(new Error('Woody stdout exceeded 32 MiB'));
      else stdout.push(chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderrBytes += chunk.length;
      if (stderrBytes > outputLimit) stop(new Error('Woody stderr exceeded 32 MiB'));
      else stderr.push(chunk);
    });
    child.stdin.on('error', (error: NodeJS.ErrnoException) => {
      // A command may close stdin early (e.g. an oversized payload refusal).
      // Return its actual exit status instead of hiding it with EPIPE.
      if (error.code !== 'EPIPE') stop(error);
    });
    child.on('error', (error) => {
      failure ??= error;
    });
    child.on('close', (exitCode, signal) => {
      clearTimeout(timer);
      if (failure) return reject(failure);
      if (exitCode === null) return reject(new Error('Woody terminated by signal ' + signal));
      try {
        const utf8 = new TextDecoder('utf-8', { fatal: true });
        resolveResult({
          stdout: utf8.decode(Buffer.concat(stdout)),
          stderr: utf8.decode(Buffer.concat(stderr)),
          exitCode,
        });
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(options.stdin);
  });
}
