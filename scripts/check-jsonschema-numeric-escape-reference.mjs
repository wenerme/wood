// Independent ECMAScript Unicode-mode reference for numeric literal escapes.
// The input domain excludes unpaired surrogate code units (Wood strict JSON).
import assert from "node:assert/strict";
import fs from "node:fs";

function valid(schema, value) {
  if (typeof schema === "boolean") return schema;
  if (schema.type === "integer") return Number.isInteger(value);
  if (typeof value === "string" && "pattern" in schema) {
    return new RegExp(schema.pattern, "u").test(value);
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    if (schema.propertyNames && !Object.keys(value).every(key => valid(schema.propertyNames, key))) return false;
    const patterns = Object.entries(schema.patternProperties || {}).map(([pattern, child]) => [new RegExp(pattern, "u"), child]);
    return Object.entries(value).every(([key, member]) => {
      const selected = patterns.filter(([pattern]) => pattern.test(key));
      if (selected.length > 0) return selected.every(([, child]) => valid(child, member));
      if ("additionalProperties" in schema) return valid(schema.additionalProperties, member);
      return schema.unevaluatedProperties !== false;
    });
  }
  throw new Error("Unexpected fixture shape");
}
const source = fs.readFileSync(new URL("../pkg/jsonschema/numeric_escape_tests.blood", import.meta.url), "utf8");
let cases = 0;
for (const line of source.split("\n")) {
  const row = /^    numeric_escape_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/.exec(line);
  if (!row) continue;
  assert.equal(valid(JSON.parse(row[1]), JSON.parse(row[2])), row[3] === "true", line);
  cases++;
}
assert.equal(cases, 80);
const bad = source.split('test "malformed numeric escapes reject schema admission"')[1].split('test "numeric escapes do not admit')[0];
let invalid = 0;
for (const line of bad.split("\n")) {
  const row = /^        r#"(.*)"#,$/.exec(line);
  if (!row) continue;
  const schema = JSON.parse(row[1]);
  assert.throws(() => new RegExp(schema.pattern, "u"), SyntaxError, line);
  invalid++;
}
assert.equal(invalid, 18);
console.log(`ECMAScript /u: ${cases} numeric literal schema goldens and ${invalid} syntax rejections agree`);
