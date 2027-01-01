import { expect, test } from 'vitest';
import { runWoody } from './run-woody.js';

test('actual Woody deterministic help and successful syntax-only stdin', async () => {
  const help = await runWoody(['peg', '--help']);
  expect(help.exitCode).toBe(0);
  expect(help.stdout).toContain('ast');
  expect(help.stdout).toContain('check');
  expect(help.stderr).toBe('');

  const result = await runWoody(['peg', 'check', '--syntax-only', '--', '-'], {
    stdin: 'start = "雪" { throw Error("NEVER EXECUTE"); }',
  });
  expect(result.exitCode).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual({ ok: true, validation: 'syntax-only', rule_count: 1 });
  expect(result.stderr).toBe('');
  const checked = await runWoody(['peg', 'check', '-'], { stdin: 'start = "x"' });
  expect(checked.exitCode).toBe(0);
  expect(JSON.parse(checked.stdout)).toEqual({ ok: true, validation: 'local-semantic-subset', rule_count: 1 });
});

test('actual Woody preserves raw action text and structured failures', async () => {
  const source = 'start = "雪" { throw Error("NEVER EXECUTE"); }';
  const result = await runWoody(['peg', 'ast', '-'], { stdin: source });
  expect(result.exitCode).toBe(0);
  const ast = JSON.parse(result.stdout);
  expect(ast.source).toBe(source);
  expect(ast.expressions.at(-1).code.text).toBe(' throw Error("NEVER EXECUTE"); ');
  expect(result.stderr).toBe('');

  const refused = await runWoody(['peg', 'check', '-'], { stdin: 'start="a"??' });
  expect(refused.exitCode).toBe(2);
  expect(refused.stdout).toBe('');
  expect(JSON.parse(refused.stderr)).toMatchObject({ kind: 'syntax', span_unit: 'utf8_byte' });

  const invalid = await runWoody(['peg', 'ast', '-'], { stdin: new Uint8Array([255]) });
  expect(invalid.exitCode).toBe(2);
  expect(invalid.stdout).toBe('');
  expect(JSON.parse(invalid.stderr)).toMatchObject({ kind: 'input' });
});

test('missing binary and invalid timeout fail explicitly without skipping', async () => {
  await expect(runWoody([], { binary: '/nonexistent/wood-test-executable' })).rejects.toThrow('Missing Woody executable');
  await expect(runWoody([], { timeoutMs: 0 })).rejects.toThrow('timeoutMs');
});

test('actual child timeout is bounded and argument vectors are not shell commands', async () => {
  // Use the current JS test runtime as a deliberately slow fixture executable;
  // no shell or command file is involved. Woody itself closes stdin promptly.
  await expect(runWoody(['-e', 'setTimeout(() => {}, 10000)'], {
    binary: process.execPath,
    timeoutMs: 100,
  })).rejects.toThrow('Woody timed out');

  const arg = 'not-a-type; literal $HOME';
  const result = await runWoody(['api-info', arg]);
  expect(result.exitCode).toBe(2);
  expect(result.stdout).toBe('');
  expect(result.stderr).toContain(arg);
});
