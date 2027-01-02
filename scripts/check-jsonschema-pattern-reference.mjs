// Independent Node ECMAScript /u oracle for the exact sequence subset.
// This checks expected fixture data, not the Wood matcher executable.
import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync(new URL("../pkg/jsonschema/pattern_tests.blood", import.meta.url), "utf8");
let direct = 0;
let grid = 0;
let inputs;
for (const line of source.split("\n")) {
  const inputMatch = /^    let inputs=(\[.*\])$/.exec(line);
  if (inputMatch) inputs = JSON.parse(inputMatch[1]);
  const test = /^    pattern_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/.exec(line);
  if (test) {
    const schema = JSON.parse(test[1]);
    const data = JSON.parse(test[2]);
    const expected = test[3] === "true";
    const actual = schema.propertyNames
      ? data === null || Array.isArray(data) || typeof data !== "object" ||
        Object.keys(data).every((key) => new RegExp(schema.propertyNames.pattern, "u").test(key))
      : typeof data !== "string" || new RegExp(schema.pattern, "u").test(data);
    assert.equal(actual, expected, line);
    direct++;
  }
  const row = /^    pattern_grid\((.+),("[01]+")\)\?$/.exec(line);
  if (row) {
    assert.equal(inputs.length, 31);
    const pattern = JSON.parse(row[1]);
    const bits = JSON.parse(row[2]);
    const actual = inputs.map((input) => new RegExp(pattern, "u").test(input) ? "1" : "0").join("");
    assert.equal(actual, bits, pattern);
    grid += inputs.length;
  }
}
assert.equal(direct, 63);
assert.equal(grid, 651);
console.log("ECMAScript /u: 63 direct goldens (12 official, 51 Wood) + 651 deterministic grid cases agree; no Wood engine exercised");
