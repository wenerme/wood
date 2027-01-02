// Optional reference dev check. Does not use Wood's evaluator or run a server.
// This suite contains only small JSON numbers, and checks own object members.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const reference = process.argv[2]
  ? createRequire(fileURLToPath(new URL('package.json', new URL(process.argv[2], 'file:'))))
  : require;
const Ajv2020 = reference('ajv/dist/2020.js').default;
if (reference('ajv/package.json').version !== '8.21.0') throw new Error('wrong Ajv version');
const ajv = new Ajv2020({strict: false, ownProperties: true});
const raw = readFileSync(new URL('../pkg/jsonschema/member_official_tests.blood', import.meta.url), 'utf8');
const cases = [...raw.matchAll(/^    official_member_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/gm)];
if (cases.length !== 65) throw new Error(`expected 65 vectors, got ${cases.length}`);
let matched = 0;
const expectedDivergence = new Set([
  'empty-required-name',
  'prototype-property',
]);
const divergences = new Set();
for (const [, schemaText, inputText, expectation] of cases) {
  const schema = JSON.parse(schemaText);
  const input = JSON.parse(inputText);
  const actual = ajv.compile(schema)(input);
  if (actual === (expectation === 'true')) matched++;
  else {
    let name;
    if (schemaText === '{"required":[""]}' && inputText === '{"foo":1}') {
      name = 'empty-required-name';
    } else if (schemaText === '{"properties":{"__proto__":{"type":"number"},"constructor":{"type":"number"},"toString":{"properties":{"length":{"type":"string"}}}}}' &&
               inputText === '{"__proto__":"foo"}') {
      name = 'prototype-property';
    }
    if (!name || !expectedDivergence.has(name) || expectation !== 'false' || actual !== true) {
      throw new Error(JSON.stringify({schema, input, expected: expectation==='true', actual}));
    }
    divergences.add(name);
    console.log(JSON.stringify({referenceDivergence: name, schema, input, expected: false, actual: true}));
  }
}
// If Ajv fixes either divergence without changing the pinned version, also
// stop; update the recorded reference evidence rather than silently changing it.
if (divergences.size !== expectedDivergence.size) throw new Error('Ajv divergence inventory changed');
console.log(`Ajv 8.21.0: ${matched}/${cases.length} official cases agree; ${divergences.size} pinned divergences explicitly verified`);
