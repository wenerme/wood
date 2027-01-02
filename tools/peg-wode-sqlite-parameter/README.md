# Exact Wode SQLite parameter token lexical slice

This initial native SQL language slice handles only the actual pinned Wode
SQLite `parameter_token` rule. It is **not** a complete lexer/parser,
SQLite-engine grammar conformance claim, parameter slot validator, query
AST or SQL execution. The facade
`wood.lang.sqlite.lex.parse_parameter` and `parse_parameter_units` expose a
literal token marker (`?`, `:`, `@`, `$`) and exact original UTF-16 lexeme.
Ordinary failure is None, generated resource errors are typed; strict UTF-8
conversion refuses unpaired surrogates. No PEG/compiler dependency at runtime.

The independent oracle parses Wode's actual SQLite token grammar **without
executing its host code**, computes the reachable closure of `parameter_token`,
checks that each node is action-free and extracts exact source spans in their
original order. The closure is two rules: `ident_part`, `parameter_token`.
The actual source blob is `6bc3ed3290bbe45a143b567d7ec05102627aa5e1` at
Wode `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`. Only this audited closure is
passed to pinned Peggy 5.1.1 to produce actual reference captures, with the
Peggy parser.js and peg.js Git blob identities checked. No Wode initializers,
actions, semantic predicates or arbitrary submitted code are evaluated.

589 exact start-rule inputs, 272 accepted and 317 rejected. Numbered and bare
question tokens, named/Tcl-like namespace and suffix forms, invalid boundaries,
whitespace/NUL, astral characters, isolated UTF-16 units and deterministic
mixed input cases. Every admitted capture is the exact original input, not a
coerced identifier or numeric value. The `origin.json` proves byte/UTF-16 span
provenance of each selected real rule. Grammar SHA-256
`46a15743a77153a99c7014c836a1835013cbace0e63b6ad386c500ad4cf108c2`;
JSON oracle `91c93bbe54d1c06d21ee5e3a292ac1ec4aec54024fb84c158f236f876213e11a`;
Blood oracle `e676fcb4583495c2c62db1cc27ba54e9c9ac6efc2feb22601f09cb42c893a799`.

```sh
node tools/peg-wode-sqlite-parameter/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-parameter/generate.sh /path/to/woody
```

The unchanged action-free capture backend generates an independent parser
under the child namespace `wood.lang.sqlite.lex.generated`. The generated
public recognition/capture symbols are implementation details rather than
the typed lexical facade. The scoped-private backend correctly rejects an
empty version-2 binding manifest (`scoped parser requires a semantic site`);
we use the existing public capture path rather than alter the guard or
introduce a synthetic semantic action. Two actual pinned Woody generations
produce identical 23,889-byte Blood source, SHA-256
`3969e09dad7569558c7a6a0907163388964a1b3bff040dfb26f055692283c0f2`.
No opaque semantics are removed or added.
The direct lexeme API should be documented as Wode grammar compatibility;
other SQLite grammar tokens still need their own independent validation.

## Separate PostgreSQL structural analysis

The oracle also parses the actual PostgreSQL source blob
`cb292113a3fb94991001fd63cabdfeae28ee1fcb`, derives the action-free exact
closure of numeric_token, integer_token and dollar_tag (seven rules), and
records the original rule spans and node inventory in `origin.json`. This
is a static analysis only. The source has a direct
`ident_tag_part = ident_start / [0-9]` choice with a rule reference followed
by a non-u class. The current Wood generator class-choice guard conservatively
rejects such potential Unicode optimizer interactions (source-code prediction,
not a compiled admission verdict). Do not silently weaken that guard, rewrite
these rules or claim a generated PostgreSQL lexer. No full SQL bundle code
execution is implied by either closure.

## Verified implementation receipt

On Wood main `3aafaedc373d54147d4a6dd521a7411152c275f4` plus this
isolated exact source overlay, the pinned Blood 0.0.30 compiler checked
both `wood.lang.sqlite.lex` and separate importer
`wood.examples.sqlite_parameter`; each linted with zero findings.
Native tests passed 3/3 and 1/1 respectively, including all 589 independent
UTF-16 oracle inputs. `blood pkg lock` verified five external dependencies
and kept the original workspace lock byte-identical. The generated code
has no runtime dependency on PEG or on host facilities.

Freestanding `wasm32-unknown-unknown` release build of
`wood.examples.sqlite_parameter.wood_sqlite_parameter_smoke` produced
31,496 bytes (SHA-256
`82ad805eafcc2bdd2c7e1975f259e4ded72c25119739aa605eb0d32307ceaec6`).
Actual Wasmtime and Node WebAssembly independently returned 1 with zero
imports. This is a portable lexical consumer receipt, not a browser or SQL
parser conformance test.
