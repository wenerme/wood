# Actual Wode MiniQuery Value grammar closure (experimental)

The exact 14-rule closure of Wode's native `Value` grammar includes literal,
delimited dotted ref, keyword-checked name, comments and whitespace. Rule
bodies and names are unchanged; the fixture exposes Value, ref, and name
as start rules to inspect their genuine Wode AST contracts without reducing
dependencies or pretending to parse whole MiniQuery expressions. The exact
top-level keyword initializer is retained separately and used only by the
reviewed, pinned offline Peggy reference. No JS grammar body runs in Blood.

`bindings.json` maps the eleven exact lexical code sites to trusted native
hooks. The normalized fixture-only capture representation uses tagged
literal/ref objects, raw UTF-16 string units, booleans, null, and binary64 words
(including signed zero and overflow if supported). JS parseInt behavior on
large values is independently expected, not presumed identical to Blood's
decimal parser; the actual scoped pinned Blood Native and freestanding WASM gate
verified this exact 481-case matrix, including tested rounding, overflow,
signed zero and lone UTF-16 surrogates. The reference remains authoritative;
this is not exhaustive equivalence for every possible input. This is not the public MiniQuery AST, no changes to the
handwritten predicate parser or shared evaluator.

Regenerate using already-built Woody from the same repo revision:

```sh
woody peg generate --capture --bindings tools/peg-wode-miniquery-value/bindings.json \
  --namespace-name wood.examples.peg_wode_miniquery_value_generated \
  --start-rule Value --start-rule ref --start-rule name \
  tools/peg-wode-miniquery-value/capture.peggy
node tools/peg-wode-miniquery-value/oracle.cjs /path/to/pinned/wode /path/to/peggy
```

Oracle compares the exact full original grammar and exact closure against the
same normalized fixture values, then emits independent Blood cases. The next
grammar migration now includes narrow action-free named plucks and the exact
Values closure with inherited repeated action prefixes. See the separate
wrapper and Values fixture READMEs. No unsupported code or grammar
dependency is silently removed.
