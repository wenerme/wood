// Optional dev oracle; no arbitrary-precision claim; fixed official corpus.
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
const raw = readFileSync(new URL('../pkg/jsonschema/const_official_tests.blood', import.meta.url), 'utf8');
const cases = [...raw.matchAll(/^    const_official_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/gm)];
if (cases.length !== 55) throw new Error(`expected 55 vectors, got ${cases.length}`);
for (const [, schemaText, inputText, expectation] of cases) {
  const schema = JSON.parse(schemaText);
  const input = JSON.parse(inputText);
  const actual = ajv.compile(schema)(input);
  if (actual !== (expectation === 'true')) throw new Error(JSON.stringify({schema, input, expectation, actual}));
}
console.log('Ajv 8.21.0: all 55 pinned official const vectors agree');
