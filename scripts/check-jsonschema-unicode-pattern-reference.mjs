// Independent ECMAScript /u oracle pinned to Node's Unicode17 data.
// Compare the actual generated UCD table exhaustively, plus static
// schema recognition fixtures. Does not execute the Wood matcher.
import assert from "node:assert/strict";
import fs from "node:fs";

assert.equal(process.versions.unicode, "17.0");
const table = fs.readFileSync(new URL("../pkg/jsonschema/validation_pattern_unicode.blood", import.meta.url), "utf8");
const match = /priv const PATTERN_LETTER_RANGES: \[u32; 1368\] = \[([\s\S]*?)\];?/.exec(table);
assert.ok(match);
const ranges = [...match[1].matchAll(/(\d+)u32/g)].map((m) => Number(m[1]));
assert.equal(ranges.length, 1368);
for (let i = 0; i < ranges.length; i += 2) {
  assert.ok(ranges[i] <= ranges[i + 1]);
  if (i > 0) assert.ok(ranges[i - 1] + 1 < ranges[i]);
}
const decimalMatch = /priv const PATTERN_DECIMAL_RANGES: \[u32; 144\] = \[([\s\S]*?)\];?/.exec(table);
assert.ok(decimalMatch);
const decimalRanges = [...decimalMatch[1].matchAll(/(\d+)u32/g)].map((m) => Number(m[1]));
assert.equal(decimalRanges.length, 144);
for (let i = 0; i < decimalRanges.length; i += 2) {
  assert.ok(decimalRanges[i] <= decimalRanges[i + 1]);
  if (i > 0) assert.ok(decimalRanges[i - 1] + 1 < decimalRanges[i]);
}
const decimal = /^\p{Decimal_Number}$/u;
const nonDecimal = /^\P{Decimal_Number}$/u;
const letter = /^\p{Letter}$/u;
const nonLetter = /^\P{Letter}$/u;
const digit = /^\d$/u;
const nonDigit = /^\D$/u;
const word = /^\w$/u;
const nonWord = /^\W$/u;
const whitespace = /^\s$/u;
const nonWhitespace = /^\S$/u;
let pos = 0;
let decimalPos = 0;
let decimals = 0;
let count = 0;
let letters = 0;
for (let cp = 0; cp <= 0x10ffff; cp++) {
  if (cp >= 0xd800 && cp <= 0xdfff) continue;
  while (pos < ranges.length && cp > ranges[pos + 1]) pos += 2;
  const expectedLetter = pos < ranges.length && ranges[pos] <= cp;
  while (decimalPos < decimalRanges.length && cp > decimalRanges[decimalPos + 1]) decimalPos += 2;
  const expectedDecimal = decimalPos < decimalRanges.length && decimalRanges[decimalPos] <= cp;
  const expectedDigit = cp >= 0x30 && cp <= 0x39;
  const expectedWord = expectedDigit || (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || cp === 0x5f;
  const expectedSpace = (cp >= 0x9 && cp <= 0xd) || cp === 0x20 || cp === 0xa0 ||
    cp === 0x1680 || (cp >= 0x2000 && cp <= 0x200a) || cp === 0x2028 || cp === 0x2029 ||
    cp === 0x202f || cp === 0x205f || cp === 0x3000 || cp === 0xfeff;
  const text = String.fromCodePoint(cp);
  if (letter.test(text) !== expectedLetter || nonLetter.test(text) === expectedLetter ||
      decimal.test(text) !== expectedDecimal || nonDecimal.test(text) === expectedDecimal ||
      digit.test(text) !== expectedDigit || nonDigit.test(text) === expectedDigit ||
      word.test(text) !== expectedWord || nonWord.test(text) === expectedWord ||
      whitespace.test(text) !== expectedSpace || nonWhitespace.test(text) === expectedSpace) {
    throw new Error("Unicode scalar mismatch U+" + cp.toString(16));
  }
  count++;
  if (expectedLetter) letters++;
  if (expectedDecimal) decimals++;
}
assert.equal(count, 1112064);
assert.equal(letters, 145672);
assert.equal(decimals, 770);
console.log("Unicode17: all 1,112,064 scalars agree for Letter/Decimal_Number and complements, plus digit/word/space shorthands (10 predicates), 145,672 letters, 770 decimals");

// Only the simple schema shapes in these standalone fixtures are
// handled here. Regex recognition is Node's RegExp, not a reimplementation.
function valid(schema, data) {
  if (typeof schema === "boolean") return schema;
  assert.ok(Object.keys(schema).every(k => ["type", "pattern", "propertyNames", "patternProperties", "additionalProperties", "unevaluatedProperties"].includes(k)));
  if (schema.type === "string" && typeof data !== "string") return false;
  if (schema.type === "number" && typeof data !== "number") return false;
  if (schema.type === "integer" && !Number.isInteger(data)) return false;
  const isObject = data !== null && !Array.isArray(data) && typeof data === "object";
  if (schema.type === "object" && !isObject) return false;
  if (schema.pattern && typeof data === "string" && !new RegExp(schema.pattern, "u").test(data)) return false;
  if (!isObject) return true;
  if (schema.propertyNames && !Object.keys(data).every(k => valid(schema.propertyNames, k))) return false;
  const patterns = Object.entries(schema.patternProperties || {}).map(([p, subschema]) => [new RegExp(p, "u"), subschema]);
  return Object.keys(data).every(key => {
    const selected = patterns.filter(([pattern]) => pattern.test(key));
    if (selected.length > 0) return selected.every(([, subschema]) => valid(subschema, data[key]));
    if ("additionalProperties" in schema) return valid(schema.additionalProperties, data[key]);
    return schema.unevaluatedProperties !== false;
  });
}

let vectors = 0;
const source = fs.readFileSync(new URL("../pkg/jsonschema/unicode_pattern_tests.blood", import.meta.url), "utf8");
for (const line of source.split("\n")) {
  const row = /^    unicode_pattern_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/.exec(line);
  if (!row) continue;
  assert.equal(valid(JSON.parse(row[1]), JSON.parse(row[2])), row[3] === "true", line);
  vectors++;
}
assert.equal(vectors, 76);
console.log("ECMAScript /u: 76 schema goldens (6 pinned official, 70 Wood) agree");

let optional = 0;
const optionalSource = fs.readFileSync(new URL("../pkg/jsonschema/optional_regex_tests.blood", import.meta.url), "utf8");
for (const line of optionalSource.split("\n")) {
  const row = /^    optional_regex_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$/.exec(line);
  if (!row) continue;
  assert.equal(valid(JSON.parse(row[1]), JSON.parse(row[2])), row[3] === "true", line);
  optional++;
}
assert.equal(optional, 134);
console.log("ECMAScript /u: 134 optional-regex goldens (all 91 pinned official, 43 Wood) agree");
