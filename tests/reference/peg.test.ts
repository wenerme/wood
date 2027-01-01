import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import { woodRoot, woodyBinary } from './run-woody.js';

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

test('all 20 pinned Wode grammar ASTs match actual Peggy 5.1.1 syntax oracle', async () => {
  const wode = resolve(process.env.WOOD_WODE_CHECKOUT ?? resolve(woodRoot, '.wood/reference/wode'));
  if (!existsSync(wode)) throw new Error('Missing pinned Wode checkout: ' + wode + '. Run pnpm reference:fetch or set WOOD_WODE_CHECKOUT.');
  const peggy = resolve(process.env.WOOD_PEGGY_CHECKOUT ?? dirname(dirname(require.resolve('peggy'))));
  // Reuse the actual pinned reference gate instead of creating a parallel
  // parser or duplicating its source/hash/structure/location assertions.
  const { stdout, stderr } = await execFileAsync(process.execPath, [
    resolve(woodRoot, 'scripts/check-peg-native.mjs'), woodyBinary(), wode, peggy,
  ], { cwd: woodRoot, encoding: 'utf8', timeout: 35_000, maxBuffer: 4 * 1024 * 1024 });
  expect(stderr).toBe('');
  expect(stdout).toContain('20/20 pinned syntax trees, 1269 rules, 16312 expression nodes');
});
