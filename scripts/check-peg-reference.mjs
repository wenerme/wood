// Optional development oracle. Peggy is not a dependency of Blood consumers.
// This calls only the grammar-description parser; it never calls generate,
// loads grammar imports, or executes embedded initializers/actions/predicates.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const wode = process.argv[2];
const peggyRoot = process.argv[3];
if (!wode || !peggyRoot) throw new Error('Usage: node scripts/check-peg-reference.mjs WODE_CHECKOUT PEGGY_5_1_1_CHECKOUT');
const manifest = JSON.parse(fs.readFileSync(new URL('../fixtures/peg/wode-grammar-corpus.json', import.meta.url), 'utf8'));
const blob = data => createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');
const parserPath = path.resolve(peggyRoot, 'lib/parser.js');
const moduleSource = fs.readFileSync(path.join(peggyRoot, 'lib/peg.js'));
assert.equal(blob(fs.readFileSync(parserPath)), manifest.peggy.parser_blob, 'Unexpected Peggy parser revision');
assert.equal(blob(moduleSource), manifest.peggy.peg_module_blob, 'Unexpected Peggy reserved-word source');
// Extract the simple string array from immutable checked source without
// loading the generator (whose dependencies are irrelevant to syntax parsing).
const block = /const RESERVED_WORDS = \[([\s\S]*?)\];/.exec(moduleSource.toString('utf8'));
assert.ok(block, 'Missing pinned reserved words');
const reservedWords = [...block[1].replace(/\/\/[^\n]*/g, '').matchAll(/"[^"]+"/g)].map(match => JSON.parse(match[0]));
const parser = require(parserPath);
for (const row of manifest.files) {
    const data = fs.readFileSync(path.join(wode, manifest.wode.path_prefix, row.path));
    assert.equal(blob(data), row.git_blob, row.path);
    const grammar = data.toString('utf8');
    assert.equal(grammar.length, row.utf16_units, row.path);
    const ast = parser.parse(grammar, { reservedWords });
    const counts = Object.create(null);
    function walk(node) {
        if (!node || typeof node !== 'object') return;
        if (node.type) counts[node.type] = (counts[node.type] || 0) + 1;
        for (const [key, value] of Object.entries(node)) {
            if (key !== 'location' && !key.endsWith('Location')) walk(value);
        }
    }
    walk(ast);
    assert.deepEqual(
        [ast.rules.length, counts.action || 0, counts.semantic_and || 0, counts.semantic_not || 0, counts.repeated || 0, counts.function || 0],
        [row.rules, row.actions, row.semantic_and, row.semantic_not, row.repeated, row.function_bounds],
        row.path,
    );
    console.log('PASS', row.path);
}
console.log(manifest.files.length + '/' + manifest.files.length + ' pinned Peggy grammar syntax references');
