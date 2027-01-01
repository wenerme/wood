// ECMAScript Unicode-mode reference controls, not a Wood regex implementation.
// Run with the repository's optional Node/Bun development runtime.
import assert from "node:assert/strict";

const recognition = [
  ["^.$", "\r", false],
  ["^.$", "\u2028", false],
  ["^.$", "\u2029", false],
  ["^.$", "😀", true],
  ["^\\d$", "١", false],
  ["^\\w$", "雪", false],
  ["^\\s$", "\u0085", false],
  ["^\\s$", "\ufeff", true],
  ["a$", "a\n", false],
  ["a$", "a\r", false],
  ["a$", "a\u2028", false],
  ["[a&&b]", "&", true],
  ["(?=a)a", "a", true],
  ["^(a)\\1$", "aa", true],
  ["^\\p{Letter}+$", "π", true],
];
for (const [pattern, input, expected] of recognition) {
  assert.equal(new RegExp(pattern, "u").test(input), expected, JSON.stringify([pattern, input]));
}
const invalid = ["a++", "\\A", "\\z", "[[:digit:]]", "\\p{Greek}"];
for (const pattern of invalid) {
  assert.throws(() => new RegExp(pattern, "u"), SyntaxError, pattern);
}
console.log(`ECMAScript /u: ${recognition.length + invalid.length} regex reference controls passed; no Wood engine exercised`);
