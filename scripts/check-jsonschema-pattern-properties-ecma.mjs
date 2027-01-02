// ECMAScript /u oracle for the direct boolean property-selection
// cases where Python regex or its empty-pattern helper differs.
// No Wood implementation is exercised here.
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pkg/jsonschema/pattern_properties_tests.blood", import.meta.url), "utf8");
let count = 0;
for (const line of source.split("\n")) {
  const row = /^    pattern_property_ecma_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/.exec(line);
  if (!row) continue;
  const schema = JSON.parse(row[1]);
  const data = JSON.parse(row[2]);
  const expected = row[3] === "true";
  assert.ok(Object.keys(schema).every((key) => ["patternProperties", "additionalProperties", "unevaluatedProperties"].includes(key)));
  assert.ok(data !== null && typeof data === "object" && !Array.isArray(data));
  const patterns = Object.entries(schema.patternProperties).map(([pattern, nested]) => {
    assert.equal(typeof nested, "boolean");
    return [new RegExp(pattern, "u"), nested];
  });
  const actual = Object.keys(data).every((name) => {
    const matches = patterns.filter(([regexp]) => regexp.test(name));
    if (matches.length > 0) return matches.every(([, allowed]) => allowed);
    if ("additionalProperties" in schema) {
      assert.equal(typeof schema.additionalProperties, "boolean");
      return schema.additionalProperties;
    }
    return schema.unevaluatedProperties !== false;
  });
  assert.equal(actual, expected, line);
  count++;
}
assert.equal(count, 23);
console.log("ECMAScript /u: 23 direct boolean patternProperties selection goldens passed");
