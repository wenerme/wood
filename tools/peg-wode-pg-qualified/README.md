# Exact Wode PostgreSQL context-sensitive lexical names

The public `wood.lang.postgres.lex.QualifiedRule` / `QualifiedName` facade
exposes the exact Wode `identifier`, `target_alias`, `relation_name`,
`column_name`, and `function_name` starts. It extends the existing
bare/quoted/label API without changing it. Every result contains ordered
decoded name parts, exactly as produced by the upstream grammar; the two
single-name starts yield a single part. These are lexical names, not
catalog resolution, source spelling reconstruction, or complete SQL parsing.

The first relation/column component is a reserved-aware identifier; after
the dot, all labels including keywords are valid. Relation and function
paths have at most three parts, column paths at most four. Unqualified
function names have a different keyword exclusion set; target aliases
exclude explicit-only words unless prefixed with AS. Actual Wode trivia,
including nested block comments, are recognized in permitted positions.
Quote decoding and ASCII-only case folding retain exact UTF16 values.
Strict UTF8 conversion may fail for isolated surrogate units. Whole-input
syntax mismatch is distinct from explicit resource errors.

The independent Peggy 5.1.1 oracle verifies pinned upstream source and
parser hashes, 15 unchanged rule source spans, 10 action and 3 checked
predicate sites, and four exact original keyword declarations. Only those
fixed reviewed sites execute; arbitrary upstream initializer code is not
evaluated. Native Wood receives only the exact grammar closure, with
explicit typed bindings. Keyword membership source is generated
deterministically from the four audited fixed sets in the oracle and
compares UTF16 units grouped by length. Existing name runtime remains
unchanged; a separate namespace avoids forcing unrelated consumers to
invoke an expanded allowed-start dispatcher.

The independent corpus contains 932 distinct input texts and 4,660 rule
cases, 2,331 accepted and 2,329 rejected. Every keyword in all four
sets is tested in upper-case, quoted, after-dot, before-dot and explicit AS
contexts; additional boundary/quoted/dotted/comment/Unicode cases exercise
exact decoded vectors. Accepted per start: 262 / 503 / 535 / 536 / 495.

```sh
node tools/peg-wode-pg-qualified/oracle.mjs WODE PEGGY --check
tools/peg-wode-pg-qualified/generate.sh WOODY /tmp/pg-qualified.blood
cmp /tmp/pg-qualified.blood pkg/lang/postgres/lex/qualified_generated.blood
```

The actual retained D2 Woody admits all 15 exact rules with 13 bindings
and regenerates byte-identically. Native/WASM verification of the facade,
independent consumer, and semantic/resource controls remains pending.
No new package dependencies or capabilities are required. Full SQL grammar
and typed expression/statement AST are later work.
