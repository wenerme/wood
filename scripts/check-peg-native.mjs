// Optional development parity gate. No generation, imports, embedded actions,
// initializers or semantic predicates are executed. Peggy's grammar-description
// parser is the pinned syntax oracle; this does not establish semantic parity.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const [woodyArg, wode, peggyRoot] = process.argv.slice(2);
if (!woodyArg || !wode || !peggyRoot || process.argv.length !== 5) {
    throw new Error('Usage: node scripts/check-peg-native.mjs WOODY_BINARY WODE_CHECKOUT PEGGY_5_1_1_CHECKOUT');
}
const woody = path.resolve(woodyArg);
const manifest = JSON.parse(fs.readFileSync(new URL('../fixtures/peg/wode-grammar-corpus.json', import.meta.url), 'utf8'));
const blob = data => createHash('sha1').update('blob ' + data.length + '\0').update(data).digest('hex');
const parserPath = path.resolve(peggyRoot, 'lib/parser.js');
const moduleSource = fs.readFileSync(path.join(peggyRoot, 'lib/peg.js'));
assert.equal(blob(fs.readFileSync(parserPath)), manifest.peggy.parser_blob, 'Unexpected Peggy parser revision');
assert.equal(blob(moduleSource), manifest.peggy.peg_module_blob, 'Unexpected Peggy reserved-word source');
const block = /const RESERVED_WORDS = \[([\s\S]*?)\];/.exec(moduleSource.toString('utf8'));
assert.ok(block, 'Missing pinned reserved words');
const reservedWords = [...block[1].replace(/\/\/[^\n]*/g, '').matchAll(/"[^"]+"/g)].map(match => JSON.parse(match[0]));
const parser = createRequire(import.meta.url)(parserPath);
const units = s => Array.from({ length: s.length }, (_, i) => s.charCodeAt(i));

function peggyBound(b) {
    if (!b) return null;
    switch (b.type) {
        case 'constant': return [b.type, b.value];
        case 'variable': return [b.type, units(b.value)];
        case 'function': return [b.type, b.value];
        default: throw new Error('Unexpected Peggy bound: ' + b.type);
    }
}

function peggyNode(n) {
    switch (n.type) {
        case 'named': return [n.type, units(n.name), peggyNode(n.expression)];
        case 'action': return [n.type, peggyNode(n.expression), n.code];
        case 'choice': return [n.type, n.alternatives.map(peggyNode)];
        case 'sequence': return [n.type, n.elements.map(peggyNode)];
        case 'labeled': return [n.type, n.label === null ? null : units(n.label), Boolean(n.pick), peggyNode(n.expression)];
        case 'repeated': return [n.type, peggyBound(n.min), peggyBound(n.max), n.delimiter ? peggyNode(n.delimiter) : null, peggyNode(n.expression)];
        case 'simple_and': return ['and', peggyNode(n.expression)];
        case 'simple_not': return ['not', peggyNode(n.expression)];
        case 'text':
        case 'optional':
        case 'zero_or_more':
        case 'one_or_more':
        case 'group': return [n.type, peggyNode(n.expression)];
        case 'semantic_and':
        case 'semantic_not': return [n.type, n.code];
        case 'rule_ref': return [n.type, units(n.name)];
        case 'library_ref': return [n.type, units(n.library), units(n.name)];
        case 'literal': return [n.type, units(n.value), n.ignoreCase];
        case 'class': return [n.type, n.parts.map(x => Array.isArray(x) ? ['range', units(x[0]), units(x[1])] : typeof x === 'string' ? ['single', units(x)] : ['unicode_property', x.value]), n.inverted, n.ignoreCase, n.unicode];
        case 'any': return [n.type];
        default: throw new Error('Unexpected Peggy node: ' + n.type);
    }
}

function woodBound(b) {
    switch (b.kind) {
        case 'constant': return [b.kind, b.value];
        case 'variable': return [b.kind, b.name.units];
        case 'function': return [b.kind, b.code.text];
        case 'implicit_zero': return ['constant', 0];
        case 'unbounded': return ['constant', null];
        default: throw new Error('Unexpected Wood bound: ' + b.kind);
    }
}

function woodNode(g, id, seen) {
    const n = g.expressions[id];
    assert.equal(n.id, id, 'Noncanonical arena ID');
    seen.add(id);
    const sub = child => {
        assert.ok(Number.isSafeInteger(child) && child >= 0 && child < id, 'Invalid child-before-parent arena reference');
        return woodNode(g, child, seen);
    };
    switch (n.kind) {
        case 'named': return [n.kind, n.name, sub(n.expression)];
        case 'action': return [n.kind, sub(n.expression), n.code.text];
        case 'choice': return [n.kind, n.alternatives.map(sub)];
        case 'sequence': return [n.kind, n.elements.map(sub)];
        case 'labeled': return [n.kind, n.label === null ? null : n.label.units, n.pick, sub(n.expression)];
        case 'repeated': return [n.kind, n.bounds.kind === 'exact' ? null : woodBound(n.bounds.min), woodBound(n.bounds.kind === 'exact' ? n.bounds.bound : n.bounds.max), n.delimiter === null ? null : sub(n.delimiter), sub(n.expression)];
        case 'text':
        case 'and':
        case 'not':
        case 'optional':
        case 'zero_or_more':
        case 'one_or_more':
        case 'group': return [n.kind, sub(n.expression)];
        case 'semantic_and':
        case 'semantic_not': return [n.kind, n.code.text];
        case 'rule_ref': return [n.kind, n.name.units];
        case 'library_ref': return [n.kind, n.library.units, n.name.units];
        case 'literal': return [n.kind, n.units, n.ignore_case];
        case 'class': return [n.kind, n.parts.map(x => x.kind === 'range' ? ['range', x.first, x.last] : x.kind === 'single' ? ['single', x.units] : [x.kind, x.value]), n.inverted, n.ignore_case, n.unicode];
        case 'any': return [n.kind];
        default: throw new Error('Unexpected Wood node: ' + n.kind);
    }
}

// Compare the byte spans after converting to Peggy UTF16 offsets. Code is
// independently checked against its exact raw source slice, not evaluated.
function compareLocations(reference, native, data, label) {
    const offsets = new Map([[0, 0]]);
    let byte = 0, utf16 = 0;
    for (const c of data.toString('utf8')) {
        byte += Buffer.byteLength(c);
        utf16 += c.length;
        offsets.set(byte, utf16);
    }
    let checks = 0;
    function check(kind, expected, actual) {
        checks++;
        assert.ok(offsets.has(actual.start) && offsets.has(actual.end) && actual.start <= actual.end, label + ': invalid UTF8 span ' + kind);
        assert.deepEqual(
            [offsets.get(actual.start), offsets.get(actual.end)],
            [expected.start.offset, expected.end.offset],
            label + ': ' + kind,
        );
    }
    function codeBody(expected, actual) {
        check('code body', expected, actual.body_span);
        assert.equal(data.subarray(actual.body_span.start, actual.body_span.end).toString('utf8'), actual.text, label + ': raw code');
    }
    function bound(expected, actual) {
        if (!expected?.location) return;
        if (expected.type === 'constant') check('constant bound', expected.location, actual.span);
        if (expected.type === 'variable') check('variable bound', expected.location, actual.name.span);
        if (expected.type === 'function') codeBody(expected.codeLocation, actual.code);
    }
    function walk(n, id) {
        const x = native.expressions[id];
        check(n.type, n.location, x.span);
        if (n.type === 'labeled') check('label', n.labelLocation, x.label_span);
        if (n.codeLocation) codeBody(n.codeLocation, x.code);
        if (n.type === 'choice') n.alternatives.forEach((v, i) => walk(v, x.alternatives[i]));
        if (n.type === 'sequence') n.elements.forEach((v, i) => walk(v, x.elements[i]));
        if (n.expression) walk(n.expression, x.expression);
        if (n.delimiter) walk(n.delimiter, x.delimiter);
        if (n.type === 'repeated') {
            if (x.bounds.kind === 'exact') bound(n.max, x.bounds.bound);
            else { bound(n.min, x.bounds.min); bound(n.max, x.bounds.max); }
        }
    }
    reference.rules.forEach((r, i) => {
        const w = native.rules[i];
        check('rule', r.location, w.span);
        check('rule name', r.nameLocation, w.name.span);
        walk(r.expression, w.expression);
    });
    if (reference.initializer) codeBody(reference.initializer.codeLocation, native.initializer);
    if (reference.topLevelInitializer) codeBody(reference.topLevelInitializer.codeLocation, native.top_level_initializer);
    return checks;
}

let rules = 0, nodes = 0, locations = 0;
for (const row of manifest.files) {
    const file = path.resolve(wode, manifest.wode.path_prefix, row.path);
    const data = fs.readFileSync(file);
    assert.equal(blob(data), row.git_blob, row.path);
    const source = data.toString('utf8');
    assert.equal(source.length, row.utf16_units, row.path);
    assert.ok(Buffer.from(source, 'utf8').equals(data), row.path + ': invalid UTF8');
    const reference = parser.parse(source, { reservedWords });
    const native = JSON.parse(execFileSync(woody, ['peg', 'ast', file], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 30000 }));
    assert.equal(native.format, 'wood.peg.ast/1');
    assert.equal(native.span_unit, 'utf8_byte');
    assert.equal(native.terminal_unit, 'utf16');
    assert.equal(native.source, source, row.path);
    assert.equal(native.rules.length, row.rules, row.path);
    assert.equal(native.initializer?.text ?? null, reference.initializer?.code ?? null, row.path);
    assert.equal(native.top_level_initializer?.text ?? null, reference.topLevelInitializer?.code ?? null, row.path);
    assert.equal(native.imports.length, 0, row.path + ': native imports unsupported');
    assert.equal(reference.imports.length, 0, row.path + ': corpus has unexpected imports');
    const seen = new Set();
    assert.deepEqual(native.rules.map(r => [r.name.units, woodNode(native, r.expression, seen)]),
        reference.rules.map(r => [units(r.name), peggyNode(r.expression)]), row.path);
    assert.equal(seen.size, native.expressions.length, row.path + ': unreachable arena node');
    locations += compareLocations(reference, native, data, row.path);
    rules += native.rules.length;
    nodes += native.expressions.length;
    console.log('PASS', row.path, native.rules.length, native.expressions.length);
}
console.log(manifest.files.length + '/' + manifest.files.length + ' pinned syntax trees, ' + rules + ' rules, ' + nodes + ' expression nodes, ' + locations + ' source span comparisons (not semantic/generation parity)');
