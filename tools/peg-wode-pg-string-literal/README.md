# Public exact Wode PostgreSQL full string literal facade

`wood.lang.postgres.lex.parse_string_literal` / `_units` / `_units_with`
recognize exactly the pinned Wode `string_literal` rule and return
`StringLiteral { kind, value }`. `value` is the existing shared `StringValue`
(decoded UTF16 code units with strict UTF8 conversion). `kind` is
StandardQuoted or DollarQuoted, inferred only after successful parsing from
the disjoint leading source delimiters apostrophe or dollar. It does not
claim segment count, original spelling, tag identity or SQL AST semantics.

The exact D2 verified seven-rule closure joins standard-conforming quoted
strings over its original newline continuation rule and uses exact captured
dollar-tag matching and typed count for the closing tag. The checked
predicate charges its borrowed tag length before comparison; shared lexical
Limits and Error propagate resource/hook failure. Syntax mismatch remains
None. No E-string escape handling, full SQL parser, database encoding or
length policy, generic token scanning or arbitrary host code execution.

One private dual-start generated runtime `wood.lang.postgres.lex.string_generated`
replaces the previous simple-only generated runtime, retaining the identical
first/default `single_quoted_string` contract and the old public
`parse_single_quoted_string` API. The simple 829-case independent oracle is
preserved; the full independent oracle contributes 230 cases, 135 accepted
(22 standard, 113 dollar) and 95 rejected. Existing native hooks for simple
strings are unchanged, and the verified D2 full-string hooks are reused
verbatim. Both starts have the same caps[] deps[] and no runtime PEG or host
dependency. Existing D2 standalone captures/failure/resource proofs remain
independently reproducible.

```
tools/peg-wode-pg-string-literal/generate.sh WOODY /tmp/pg-string-generated.blood
cmp /tmp/pg-string-generated.blood pkg/lang/postgres/lex/string_generated.blood
# Compatibility entry point, now generates the same canonical dual start:
tools/peg-wode-pg-string/generate.sh WOODY /tmp/pg-simple-entry.blood
cmp /tmp/pg-simple-entry.blood pkg/lang/postgres/lex/string_generated.blood
node tools/peg-wode-pg-string-literal/reference.mjs --check
```

Actual dual-start generation uses verified D2 native Woody. Both exact
independent reference oracles rerun byte-identically. Native check/lint/tests
cover the prior lexical/name/simple-string fixtures, new full branch/value
matrix and four importing consumers. The full consumer executes natively
and in zero-import freestanding WASM. The previous simple-only consumer
was rebuilt against the shared runtime: its WASM smoke is 33738 bytes vs
33728 bytes before consolidation (+10 bytes in this measured fixture, not a
universal compiler size claim). Both WASM consumers execute in Wasmtime and
Node. See `receipts/verified.json`.
