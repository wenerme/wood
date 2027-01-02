#!/usr/bin/env node
// Static pinned Peg reference; never imports/evaluates generated parser modules.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const peggyPath = process.argv[2];
if (!peggyPath) throw new Error('usage: node scripts/check-peg-module-reference.mjs /path/to/peggy');
const require = createRequire(import.meta.url);
const peggy = require(resolve(peggyPath));
assert.equal(peggy.VERSION, '5.1.1');
const lib = "First='a'\nSecond='b'\nHidden='c'";
const root = "import def, {First as alias} from './lib.js'\nimport * as lib from './lib.js'\nStart = def alias lib.Second Local\nLocal='x'";
const options = { output: 'source', format: 'es' };
const implicit = peggy.generate(lib, options);
const explicit = peggy.generate(lib, { ...options, allowedStartRules: ['Second', 'First'] });
assert.match(implicit, /let peg\$startRuleFunction = peg\$parseFirst;/);
assert.match(explicit, /let peg\$startRuleFunction = peg\$parseSecond;/);
assert.match(explicit, /const peg\$allowedStartRules = \[\s*"Second",\s*"First"\s*\];/);
assert.doesNotMatch(explicit, /Hidden: peg\$parseHidden/);
const ast = peggy.parser.parse(root);
assert.equal(ast.imports.length, 2);
assert.deepEqual(ast.imports.map(x => x.from.module), ['./lib.js', './lib.js']);
const source = peggy.generate(root, options);
const calls = [...source.matchAll(/peg\$callLibrary\(peg\$import\d+(?:, ([^\n]+?))?\)/g)].map(x => x[1] ?? "undefined");
assert.deepEqual([...new Set(calls)].sort(), ['"First"', '"Second"', 'undefined'].sort());
assert.doesNotThrow(() => peggy.generate("import {Hidden as unused} from './lib.js'\nStart='x'", options));
assert.throws(() => peggy.generate(lib, { ...options, allowedStartRules: ['Unknown'] }));
console.log(JSON.stringify({ reference: peggy.VERSION, defaultImplicit: 'First', defaultConfigured: 'Second', configuredStarts: ['Second', 'First'], stubArguments: [...new Set(calls)].sort(), hiddenNotExported: true, noModuleExecution: true }));
