# Exact Wode SQLite trivia lexical rules

This additive slice of `wood.lang.sqlite.lex` recognizes entire inputs against
five exact Wode SQLite trivia rules. `TriviaRule.OptionalSequence` and
`RequiredSequence` correspond to `_` and `__`; `White`, `LineComment` and
`BlockComment` select the exact single-rule boundaries. The typed facade
`recognize_trivia` and `recognize_trivia_units` returns false on mismatch and
explicit typed resource errors on refusal. There is no SQL parser, token
scanning, partial offset, comment rewriting or SQLite-engine conformance claim.

The source is the actual SQLite token grammar from Wode revision
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1`. The oracle structurally parses
that upstream source, audits the selected closure's node kinds, and extracts
exact original rule spans; no executable Wode semantics are removed or run.
Only the resulting five action-free rules are passed to Peggy 5.1.1. This
preserves Wode's important edge behavior: `/*` alone fails, `/*x` is an
accepted EOF-terminated block comment, and `/*x*/x` fails as a complete
comment lexeme. CR is accepted inside a line comment but LF ends it.
Whitespace is exactly the upstream class (including BOM, not NBSP or VT).
UTF-16 raw code units are tested including lone surrogates and NUL boundaries.

616 distinct inputs × five start rules = 3,080 independent Peggy outcomes;
accepted counts respectively 260,259,6,49,81. The JSON and Blood fixtures
are deterministic. SHA-256: closure
`727b6b46f5c16a53545099c00fa0a57583a62d3afc455cff1dbbec4158260861`, JSON
`321cff70549364f6b28f7973c4e80819c6e382feaf23db904ccfd705d3e2d2db`, Blood
`b01acb338c91d6b8b8e7110c05399214c1f35d09386a0524f4c3b9b323079795`.

```sh
node tools/peg-wode-sqlite-trivia/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-trivia/generate.sh /path/to/woody
```

The existing action-free recognition backend admitted the unchanged grammar
with all five allowed starts. Two actual Woody generations (same generator
and CLI source as main `3aafaed`) were byte-identical; 12,236 bytes SHA-256
`c2327ff1485033d26becc16c6c56566455797fafc802bf919839cf23d46a4be6`.
The standalone generator child namespace `wood.lang.sqlite.lex.trivia_generated`
has no runtime PEG dependency. The facade and independent importing examples are verified below. This overlay
uses the already validated SQLite parameter slice's existing package
manifest; no duplicated manifest, new library dependency or capability is needed.


## Verified implementation receipt

Wood exact candidate `6ec95c20025a67320459c27fce6464a2a10e768a` plus this
isolated overlay, pinned Blood 0.0.30: package and independent importing
example checked and linted with zero findings; Native SQLite tests 5/5
(including all 3,080 independent trivia outcomes plus existing parameter
regressions), importer 1/1. Explicit FFI export symbol is declared only in
the smoke example's manifest. `blood pkg lock` verified five external
dependencies and left the original lock byte-identical.

Freestanding `wasm32-unknown-unknown` release export
`wood.examples.sqlite_trivia.wood_sqlite_trivia_smoke` produced 23,524 bytes,
SHA-256 `cd39b42e2d2ba9f9b41e42ec215ecb4830c1bf0773397be08a33c2b249f96f4c`.
Actual Wasmtime and Node each executed export value 1; module has zero
imports. This verifies the portable typed lexical consumer, not a browser
or full SQL grammar.
