# SQLite foreign-key REFERENCES clause

Exact full DdlReferences closure, Wode
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, Peggy 5.1.1.
The original rule sources, spans, action bodies and helper hashes are
recorded in origin.json. This is the complete foreign-key clause, not a
CREATE TABLE or ALTER TABLE statement parser. No SQL is executed.

Typed AST preserves quoted referenced table, absent versus nonempty list
of columns, ordered repeated MATCH/ON DELETE/ON UPDATE clauses,
five referential actions, absent or present DEFERRABLE/NOT DEFERRABLE
and optional INITIALLY DEFERRED/IMMEDIATE. It preserves source locations
for the root and each reference option as UTF-16 code unit offsets.
Duplicate options are intentionally not consolidated or validated against
a live database. Canonical formatting uses shared identifier formatting,
and UTF-8 conversion refuses unpaired surrogates instead of replacing them.

The pinned reference runs only reviewed grammar/helper source, with
920 independent input outcomes (588 accepted exact AST and canonical
readback, 332 non-matches). An independent check uses the actual full
committed Wode parser/formatter and wraps each clause in an inert
CREATE TABLE syntax string, rebasing nested locations. All 588 accepted
ASTs and formatted outputs match the full parser; it accepts 25 of the
isolated clause non-matches in the broader table declaration context
and rejects 307. No database is opened.

```sh
node tools/peg-wode-sqlite-references/oracle.mjs .wood/reference/wode node_modules/peggy --check
bun tools/peg-wode-sqlite-references/full-reference.mjs .wood/reference/wode
tools/peg-wode-sqlite-references/generate.sh target/woody /tmp/references-generated.blood
cmp pkg/lang/sqlite/references/generated.blood /tmp/references-generated.blood
```
