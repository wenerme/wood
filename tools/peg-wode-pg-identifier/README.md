# Exact Wode PostgreSQL lexical names

Additive `wood.lang.postgres.lex.NameValue`, `NameKind`, `NameRule` and
`parse_name`/`parse_name_units`/`parse_name_units_with`. BareIdentifier folds
ASCII A-Z only; QuotedIdentifier requires a nonempty quoted body and decodes
paired double quotes; Label accepts either including keywords. This is not
Wode's reserved-aware `identifier` rule, SQL lexer/parser, server identifier
length validation or schema/name resolution. It shares the typed lexical
Limits and Error contract; syntax mismatch returns None, resource refusal
and unexpected hook-state failure remain explicit. Strict UTF8 conversion
refuses isolated surrogates instead of replacement.

Exact six original Wode rules selected by pinned source locations. Three
reviewed, fixed executable action bodies only: ASCII lowercase `raw`,
escaped double quote literal, and `value.join("")`. V2 binding manifest
pins body, byte span and exact ordered lexical captures. The independent
oracle parses the full pinned source structurally without evaluation, then
verifies the original blob, selected node kinds, local refs and three exact
reviewed actions before generating/executing only that selected closure.
No upstream host initializer or other action/predicate runs. Native typed
hooks check source/capture invariants and never accept new grammar syntax.

2112 independent whole-input cases: 688 accepted, 1424 rejected. Each of
three starts uses 704 inputs with exact UTF16 decoded values (144/200/344
accepted respectively). Includes every ASCII unit, selected non-ASCII and
surrogates, reserved-looking names, quotes, malformed mixtures and strict
conversion controls. The original PostgreSQL rule allows reserved-looking
names through `label`; no claim of full SQL identifier validation.

```
node tools/peg-wode-pg-identifier/oracle.mjs WODE PEGGY --check
tools/peg-wode-pg-identifier/generate.sh WOODY /tmp/pg-identifier.blood
cmp /tmp/pg-identifier.blood pkg/lang/postgres/lex/identifier_generated.blood
```

Generated through the scoped-private Blood backend in the separate
identifier_generated namespace, using retained verified Woody. The capture
runtime is internal, so the existing numeric/trivia recognizer remains the
only recognition runtime for its eight starts. No dependency on wood.peg or
host capabilities is introduced. The public library and independent `examples/postgres-identifier` consumer
were verified in an isolated workspace containing only this lexical package
and its two independent consumers. Native tests cover all 2112 decoded-name
cases and existing 1053 lexical cases, including malformed hook-contract
controls. The freestanding WASM consumer has zero imports and invokes
successfully in Wasmtime and Node. See `receipts/verified.json`.
