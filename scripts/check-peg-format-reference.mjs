// Development-only formatting differential: exact pinned Peggy grammar parser
// and Wode corpus. Never generate parsers, evaluate actions, or load imports.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const [woodyArg, wode, peggyRoot] = process.argv.slice(2);
if (!woodyArg || !wode || !peggyRoot || process.argv.length !== 5) {
    throw new Error('Usage: node scripts/check-peg-format-reference.mjs WOODY_BINARY WODE_CHECKOUT PEGGY_5_1_1_CHECKOUT');
}
const woody = path.resolve(woodyArg);
const manifest = JSON.parse(fs.readFileSync(new URL('../fixtures/peg/wode-grammar-corpus.json', import.meta.url), 'utf8'));
const blob = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
const parserPath = path.resolve(peggyRoot, 'lib/parser.js');
const moduleBytes = fs.readFileSync(path.join(peggyRoot, 'lib/peg.js'));
assert.equal(blob(fs.readFileSync(parserPath)), manifest.peggy.parser_blob, 'Unexpected Peggy parser revision');
assert.equal(blob(moduleBytes), manifest.peggy.peg_module_blob, 'Unexpected Peggy reserved-word source');
const block = /const RESERVED_WORDS = \[([\s\S]*?)\];/.exec(moduleBytes.toString('utf8'));
assert.ok(block);
const reservedWords = [...block[1].replace(/\/\/[^\n]*/g, '').matchAll(/"[^"]+"/g)].map(m => JSON.parse(m[0]));
const parser = createRequire(import.meta.url)(parserPath);
const parse = source => parser.parse(source, { reservedWords });
const format = source => execFileSync(woody, ['peg', 'fmt', '-'], {
    input: source, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, timeout: 30000,
});

// Retain the entire grammar tree, including original code strings and literal
// units. Remove only Peggy's source-location metadata; no semantic filtering.
function semantic(value) {
    if (Array.isArray(value)) return value.map(semantic);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value)
            .filter(([key]) => key !== 'location' && !key.endsWith('Location'))
            .map(([key, field]) => [key, semantic(field)]));
    }
    return value;
}
function rootIndent(source, rule) {
    const pos = rule.location.start.offset;
    let start = pos;
    while (start > 0) {
        const c = source[start - 1];
        if (c === '\r' || c === '\n') break;
        if (c !== ' ' && c !== '\t') return null;
        start--;
    }
    return source.slice(start, pos) + '  ';
}
// Independent formula using Peggy UTF-16 locations, not Wood byte spans.
// The original gap is retained whenever comments or Unicode trivia occur.
function expectedGap(gap, indent, uncertainRoot) {
    // Peggy may omit transparent group delimiters from child spans. A
    // direct gap containing parentheses is not an exact separator span;
    // never guess the token position. Exact grouped controls cover it.
    if (/[()]/.test(gap)) return { eligible: false, verified: false, text: gap };
    const m = /^([ \t\r\n]*)\/([ \t\r\n]*)$/.exec(gap);
    if (!m) return { eligible: false, verified: true, text: gap };
    let [, left, right] = m;
    if (uncertainRoot && /[\r\n]/.test(left)) return { eligible: true, verified: false, text: gap };
    if (!/[\r\n]/.test(left)) left = ' ';
    else if (indent !== null) {
        const last = Math.max(left.lastIndexOf('\r'), left.lastIndexOf('\n'));
        left = left.slice(0, last + 1) + indent;
    }
    if (!/[\r\n]/.test(right)) right = ' ';
    return { eligible: true, verified: true, text: left + '/' + right };
}
function choices(ast, source) {
    const result = [];
    function visit(node, root, indent, rule) {
        if (node.type === 'choice') {
            // A transparent top-level group can share the rule AST root.
            // A parenthesis in the prefix makes root indentation uncertain
            // from the official AST alone, so omit that specific check.
            const uncertainRoot = root &&
                /[()]/.test(source.slice(rule.location.start.offset, node.location.start.offset));
            for (let i = 1; i < node.alternatives.length; i++) {
                const left = node.alternatives[i - 1];
                const right = node.alternatives[i];
                const start = left.location.end.offset;
                const end = right.location.start.offset;
                const gap = source.slice(start, end);
                result.push({ start, end, gap, ...expectedGap(gap, root ? indent : null, uncertainRoot) });
            }
            for (const child of node.alternatives) visit(child, false, indent, rule);
        } else {
            for (const child of node.elements ?? []) visit(child, false, indent, rule);
            if (node.expression) visit(node.expression, root && node.type === 'named', indent, rule);
            if (node.delimiter) visit(node.delimiter, false, indent, rule);
        }
    }
    for (const rule of ast.rules) visit(rule.expression, true, rootIndent(source, rule), rule);
    return result;
}
function verify(source, label, expected = null) {
    const original = parse(source);
    const formatted = format(source);
    if (expected !== null) assert.equal(formatted, expected, label + ': exact formatting');
    assert.equal(format(formatted), formatted, label + ': idempotence');
    // No non-horizontal byte may change, even in comments and raw code.
    assert.equal(formatted.replace(/[ \t]/g, ''), source.replace(/[ \t]/g, ''), label + ': non-horizontal source bytes');
    const output = parse(formatted);
    assert.deepEqual(semantic(output), semantic(original), label + ': semantic AST');
    const before = choices(original, source);
    const after = choices(output, formatted);
    assert.equal(after.length, before.length, label + ': choice count');
    for (let i = 0; i < before.length; i++) {
        if (before[i].verified) assert.equal(after[i].gap, before[i].text, label + ': independent choice span ' + i);
    }
    return {
        changed: formatted !== source,
        choices: before.length,
        changedChoiceGaps: before.filter(x => x.verified && x.gap !== x.text).length,
        verifiedChoiceGaps: before.filter(x => x.verified).length,
        skippedTransparentGroupSpans: before.filter(x => !x.verified).length,
        preservedComplexGaps: before.filter(x => x.verified && !x.eligible).length,
    };
}
// Exercise actual formatting on the real corpus, even when upstream files
// are already canonical. Perturb up to three independently verified direct
// choice gaps per file, only ASCII horizontal trivia. No host text changes.
function perturbCanonicalChoices(source) {
    const ast = parse(source);
    const edits = [];
    for (const choice of choices(ast, source)) {
        if (!choice.verified || !choice.eligible || choice.gap !== choice.text) continue;
        const match = /^([ \t\r\n]*)\/([ \t\r\n]*)$/.exec(choice.gap);
        assert.ok(match);
        let [, left, right] = match;
        if (!/[\r\n]/.test(left)) left = '\t\t';
        if (!/[\r\n]/.test(right)) right = '\t';
        const replacement = left + '/' + right;
        if (replacement === choice.gap) continue;
        edits.push({ start: choice.start, end: choice.end, replacement });
        if (edits.length === 3) break;
    }
    let output = source;
    let last = source.length;
    for (const edit of edits.sort((a,b) => b.start - a.start)) {
        assert.ok(edit.end <= last, 'Overlapping independent choice edits');
        output = output.slice(0, edit.start) + edit.replacement + output.slice(edit.end);
        last = edit.start;
    }
    if (edits.length > 0) assert.deepEqual(semantic(parse(output)), semantic(ast), 'Perturbation changed Peggy AST');
    return { source: output, edits: edits.length };
}
const controls = [
    ["start=('a'/'b')/('c'/'d')", "start = ('a' / 'b') / ('c' / 'd')"],
    ["  start='a' /\r\n\t'b'\r\n\t/'c'\r\n", "  start = 'a' /\r\n\t'b'\r\n    / 'c'\r\n"],
    ["start=('a'\n\t/'b')\n\t/'c'", "start = ('a'\n\t/ 'b')\n  / 'c'"],
    ["start \"display\"='a'\n\t/'b'", "start \"display\" = 'a'\n  / 'b'"],
    ["start='x'; other='a'\n\t/'b'", "start = 'x'; other = 'a'\n\t/ 'b'"],
    ["start=('/'/[/]/'a/b') { return 4/2; }/'x'", "start = ('/' / [/] / 'a/b') { return 4/2; } / 'x'"],
    ["start='a'/* left / */ / /* right / */'b'", "start = 'a'/* left / */ / /* right / */'b'"],
    ["start='a' / 'b'", "start = 'a' / 'b'"],
    ["start='a'// slash /\n\t/'b'", "start = 'a'// slash /\n\t/'b'"],
    ["{{const x='a/b';}}\nstart=&{ return x==='a/b'; } 'a'/'b'", "{{const x='a/b';}}\nstart = &{ return x==='a/b'; } 'a' / 'b'"],
    ["start=('a'\n\t/'b')", "start = ('a'\n\t/ 'b')"],
    ["start=('a' /* inside */)/('b')", "start = ('a' /* inside */) / ('b')"],
    ["import 'module.js'\nstart='a'/'b'", "import 'module.js'\nstart = 'a' / 'b'"],
];
const controlResults = controls.map(([source, expected], i) => verify(source, 'control ' + i, expected));
const corpusResults = [];
for (const row of manifest.files) {
    const file = path.resolve(wode, manifest.wode.path_prefix, row.path);
    const bytes = fs.readFileSync(file);
    assert.equal(blob(bytes), row.git_blob, row.path);
    const source = bytes.toString('utf8');
    assert.ok(Buffer.from(source, 'utf8').equals(bytes));
    assert.equal(source.length, row.utf16_units, row.path);
    const result = verify(source, row.path);
    const perturbed = perturbCanonicalChoices(source);
    if (perturbed.edits > 0) {
        // The current corpus is canonical; for future source revisions,
        // restore the independently verified formatted baseline instead.
        verify(perturbed.source, row.path + ': perturbed choices', format(source));
    }
    corpusResults.push({ path: row.path, ...result, perturbedChoiceGaps: perturbed.edits });
}
console.log(JSON.stringify({
    scope: 'pinned Peggy syntax AST and choice-gap formatting; no host code execution',
    controls: controlResults,
    corpus: corpusResults,
    totals: {
        controls: controlResults.length,
        files: corpusResults.length,
        changedFiles: corpusResults.filter(x => x.changed).length,
        choiceGaps: corpusResults.reduce((sum, x) => sum + x.choices, 0),
        changedChoiceGaps: corpusResults.reduce((sum, x) => sum + x.changedChoiceGaps, 0),
        verifiedChoiceGaps: corpusResults.reduce((sum, x) => sum + x.verifiedChoiceGaps, 0),
        skippedTransparentGroupSpans: corpusResults.reduce((sum, x) => sum + x.skippedTransparentGroupSpans, 0),
        preservedComplexGaps: corpusResults.reduce((sum, x) => sum + x.preservedComplexGaps, 0),
        perturbedFiles: corpusResults.filter(x => x.perturbedChoiceGaps > 0).length,
        perturbedChoiceGaps: corpusResults.reduce((sum, x) => sum + x.perturbedChoiceGaps, 0),
    },
}, null, 2));
