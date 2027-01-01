// Development-only differential check of pinned syntax/label passes. No code
// generation, grammar imports or embedded action/predicate execution.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const [woodyArg, peggyRoot] = process.argv.slice(2);
if (!woodyArg || !peggyRoot || process.argv.length !== 4) {
    throw new Error('Usage: node scripts/check-peg-label-reference.mjs WOODY_BINARY PEGGY_5_1_1_CHECKOUT');
}
const woody = path.resolve(woodyArg);
const pinned = {
    'lib/parser.js': '7170350632c02f6c0755bfd4e9c7836cc8d7f1a6',
    'lib/peg.js': 'd2a42492cf195e028f545e070173842d56579f11',
    'lib/compiler/visitor.js': 'df8cd284e2e4d36a5b703fccd036bf6653582390',
    'lib/compiler/passes/report-duplicate-labels.js': '204e9c7ee0600522aadc33b1a2a089bb105f7e54',
    'lib/compiler/passes/report-incorrect-plucking.js': '443f354d7e6b90c8ab947422d91b32216e3e29b1',
};
const require = createRequire(import.meta.url);
for (const [name, expected] of Object.entries(pinned)) {
    const data = fs.readFileSync(path.join(peggyRoot, name));
    const actual = createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');
    assert.equal(actual, expected, name + ': wrong revision');
}
const lib = name => require(path.resolve(peggyRoot, name));
const parser = lib('lib/parser.js');
const duplicate = lib('lib/compiler/passes/report-duplicate-labels.js');
const pluck = lib('lib/compiler/passes/report-incorrect-plucking.js');
const moduleSource = fs.readFileSync(path.join(peggyRoot, 'lib/peg.js'), 'utf8');
const block = /const RESERVED_WORDS = \[([\s\S]*?)\];/.exec(moduleSource);
assert.ok(block);
const reservedWords = [...block[1].replace(/\/\/[^\n]*/g, '').matchAll(/"[^"]+"/g)].map(m => JSON.parse(m[0]));

const cases = [
    ...reservedWords.map(word => `start = ${word}:'a'`),
    ...['as','async','from','get','of','set','abstract','native'].map(word => `start = ${word}:'a'`),
    String.raw`start = \u0072eturn:'a'`, "start = @return:'a'", "return = 'a'\nstart = return", "await = 'a'\nstart = await",
    "start = a:'a' a:'b'", "start = a:'a' (a:'b')", "start = a:'a' (a:'b' / a:'c')",
    String.raw`start = a:'a' \u0061:'b'`, "start = '雪' a:'x' a:'y'", "start = a:'a' a:'b' a:'c'", "start = a:'a' 'b'|.., a:'c'|",
    "start = a:(a:'a')", "start = (a:'a') a:'b'", "start = a:'a' / a:'b'", "start = ('a' / a:'a' / 'a') a:'a'", "start = (a:'a' {}) a:'b'",
    "start = $(a:'a') a:'b'", "start = &(a:'a') a:'b'", "start = !(a:'a') a:'b'", "start = (a:'a')? a:'b'", "start = (a:'a')* a:'b'",
    "start = (a:'a')+ a:'b'", "start = (a:'a')|2..3| a:'b'", "start = 'a'|2..3, a:'a'| a:'b'", "start = a:'a'\nnext = a:'b'",
    'start = @&{}', 'start = @label:!{}', "start = @'a' {}", "start = ('a' @'b') {}", "start = x:(@'a') {}", "start = @x:('a' @'b') {}", "start = 'a' @('b' @'c' { })",
    "start = @'a'", "start = @'a' / @'b'", "start = 'a' @b:'b' 'c'", "start = @'a' @'b'", "start = a:'a' @'b' &{}",
];

function span(source, loc) {
    return { start: Buffer.byteLength(source.slice(0, loc.start.offset)), end: Buffer.byteLength(source.slice(0, loc.end.offset)) };
}
function reference(source) {
    let ast;
    try { ast = parser.parse(source, { reservedWords }); }
    catch (error) { return [{kind: 'syntax', message: error.message, span: span(source, error.location)}]; }
    const out = [];
    for (const [kind, pass] of [['duplicate-label', duplicate], ['invalid-pluck', pluck]]) {
        pass(ast, {}, {error(message, loc, related) {
            out.push({kind, message, span: span(source, loc), related: span(source, related[0].location)});
        }});
    }
    return out;
}
function native(source) {
    const r = spawnSync(woody, ['peg', 'check', '-'], {input: source, encoding: 'utf8', timeout: 10000, maxBuffer: 1024 * 1024});
    if (r.error) throw r.error;
    assert.ok([0, 2].includes(r.status), source + ': unexpected exit ' + r.status);
    const errors = r.stderr.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    assert.equal(r.status, errors.length ? 2 : 0, source);
    return errors.map(({kind, message, span, related}) => ({kind, message, span, ...(related ? {related} : {})}));
}
for (const source of cases) assert.deepEqual(native(source), reference(source), source);

// Explicitly stricter Wood behavior: Peggy's plain JS label environment does
// not store __proto__ as an own property. Do not copy that implementation quirk.
const proto = "start = __proto__:'a' __proto__:'b'";
assert.deepEqual(reference(proto), []);
assert.equal(native(proto)[0].kind, 'duplicate-label');
console.log(`${cases.length}/${cases.length} pinned label/pluck diagnostic cases; 1 documented stricter case`);
