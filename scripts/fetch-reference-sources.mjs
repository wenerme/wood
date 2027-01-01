// Explicit opt-in fetch of source-only, immutable Wode reference fixtures.
// Test execution never fetches dependencies or runs code from Wode.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(fs.readFileSync(new URL('../fixtures/peg/wode-grammar-corpus.json', import.meta.url), 'utf8'));
const cache = path.join(root, '.wood/reference');
const destination = path.join(cache, 'wode');
const blob = data => createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');

function verifyCheckout(dir) {
  for (const row of manifest.files) {
    const data = fs.readFileSync(path.join(dir, manifest.wode.path_prefix, row.path));
    assert.equal(blob(data), row.git_blob, 'Unexpected pinned fixture: ' + row.path);
  }
}

if (fs.existsSync(destination)) {
  verifyCheckout(destination);
  console.log('Pinned Wode grammar source cache already verified: ' + destination);
} else {
  fs.mkdirSync(cache, { recursive: true });
  const temporary = fs.mkdtempSync(path.join(cache, 'wode-fetch-'));
  try {
    const git = (...args) => execFileSync('git', ['-C', temporary, ...args], { stdio: 'inherit', timeout: 120_000 });
    git('init', '--quiet');
    git('remote', 'add', 'origin', 'https://github.com/' + manifest.wode.repository + '.git');
    git('fetch', '--filter=blob:none', '--no-tags', '--depth=1', 'origin', manifest.wode.revision);
    // Keep only the reference grammar source directory in the working tree.
    git('sparse-checkout', 'init', '--cone');
    git('sparse-checkout', 'set', manifest.wode.path_prefix);
    git('checkout', '--quiet', '--detach', manifest.wode.revision);
    verifyCheckout(temporary);
    fs.renameSync(temporary, destination);
    console.log('Pinned Wode grammar source cache verified: ' + destination);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}
