# Exact PostgreSQL trivia and string-continuation closure

Five action-free rules from Wode's pinned PostgreSQL 19 grammar: `_`,
`line_comment`, recursively nested `block_comment`, `string_continuation`,
and `EOF`. No SQL statement parsing or string-literal decoding is implied.
The lexical slice preserves the important PostgreSQL distinction: nested
block comments are valid trivia, but only a separator containing a line
break and permitted spaces/line comments joins standard SQL strings.

The prior verified Woody build e816c752f663cc1ac6e3db5a4891334e7a67f203f6cc27a5a921f895a8ded9e0
actually refused this exact closure (exit 2, baseline-diagnostic.json).
The existing conservative Unicode merge guard treated the reference to
line_comment as a possible positive class. Peggy 5.1.1's asClass excludes
sequences, and its merge visitor only visits sequence children. A sequence
with at least two elements therefore cannot be collapsed to a class by
that optimization. Extend the already bounded negative proof from inverted
classes to multi-element sequences; aliases, text/group wrappers and
choices containing a proven barrier preserve the proof. Unknown or cyclic
paths remain conservative, and actual generated recognition semantics,
positive Unicode merge restrictions and resource guards are unchanged.

Independent fixture: 300 whole-input cases (94 continuation, 79 trivia,
61 line comment, 59 block comment, 7 EOF), 127 accepted and 173 rejected.
Exact captures distinguish undefined/null/list/text and retain UTF16 code
units across nested comments, non-BMP, lone surrogates, control characters,
NUL and malformed comments. The upstream source is structurally parsed and
its exact blob/hash/rule spans verified; only the five inspected action-free
rules are generated and executed by the reference Peggy5.1.1. Original rule
spans each retain their LF terminators; the assembled closure inserts one
inter-rule LF and no redundant final LF. The independent golden remained
byte-identical when the final delimiter was canonicalized.

```
node scripts/prepare-peg-wode-pg-trivia.mjs /path/to/wode /path/to/peggy --check
woody peg generate --capture --namespace-name wood.examples.peg_wode_pg_trivia_generated --start-rule string_continuation --start-rule _ --start-rule line_comment --start-rule block_comment --start-rule EOF tools/peg-wode-pg-trivia/capture.peggy
```

Embedded upstream host-language code never executes. The standalone
`examples/peg-wode-pg-trivia-generated` package has no dependencies; its
actual generated source regenerates byte-identically. Its native and WASM
smoke checks all 300 cases, default start and a low resource limit control.
See `receipts/verified.json`.
