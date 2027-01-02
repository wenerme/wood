# SQLite PRAGMA statement closure

Exact WritePragma and transitively referenced rules from Wode
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, Peggy 5.1.1. The pinned
sources, spans, action bodies and helper hashes are in origin.json.
This covers the remaining alternative in the original ControlStatement
beside the five transaction alternatives. It parses/formats AST only;
no SQL is executed and no database-specific semantics are checked.

Typed syntax retains one/two-part names, absent/equals/parentheses
argument form, original numeric spelling after removing sign trivia,
identifier quote styles, and reserved ON/DELETE/DEFAULT in argument
position. Root and value locations are UTF-16 code units matching Wode.
The original semantic predicate rejects underscores in the normalized
number, not comments. Hexadecimal values exceeding 16 significant digits
are distinguished from syntax mismatch. UTF-16 output preserves lone
surrogates, UTF-8 refuses them.

The reference runs only a fixed, audited pinned rule/helper closure.
The corpus covers 786 independent outcomes, including 485 accepted
canonical formatter readbacks, 290 mismatches and 11 Wode hard numeric
errors. Generated bindings project raw identifier spelling and reuse the
existing canonical lexer; numeric width checks share the lexical helper.
Identifier formatting is extracted into the lexical library and reused
by transaction formatting.

```sh
node tools/peg-wode-sqlite-pragma/oracle.mjs .wood/reference/wode node_modules/peggy --check
tools/peg-wode-sqlite-pragma/generate.sh target/woody /tmp/pragma-generated.blood
cmp pkg/lang/sqlite/pragma/generated.blood /tmp/pragma-generated.blood
```
