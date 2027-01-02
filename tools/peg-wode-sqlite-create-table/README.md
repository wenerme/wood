# SQLite non-expression CREATE TABLE

Pinned Wode revision 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d and Peggy 5.1.1.
The definition form of DdlCreateTable is retained, including TEMP/TEMPORARY,
IF NOT EXISTS, qualified names, ordered nonempty columns, non-expression
table PRIMARY KEY, UNIQUE and FOREIGN KEY constraints, and ordered
STRICT/WITHOUT ROWID options. CTAS, table CHECK, expression-dependent
column constraints and outer script delimiters are intentionally omitted.
No SQL is executed; no database-dependent validity is inferred.

The original Wode rule spans, retained/omitted alternatives and two
localized grammar factorizations are recorded in origin.json. The existing
column boolean factoring retains NOT NULL/NULL code. The parenthesized
key-term pluck is factored into an action-free rule because the direct
local pluck was rejected by Woody (span 2950..2961). Both original and
factored Peggy grammars are independently tested. Duplicate collations
remain an immediate semantic failure, as does the numeric width rule;
the current generator reports a single SemanticHookFailed, so the
typed AST parser emits SemanticViolation without inventing a specific
cause. Golden cases track the two causes separately.

AST columns and reference clauses reuse the existing independently
verified portable packages, including fully rebased nested locations.
The recursive key term preserves its original name, collation and
direction and formats canonically without redundant parentheses.
All spans use UTF-16 offsets. Shared identifier and existing column
and reference formatters are reused. Exact full pinned Wode parser
and formatter comparisons are performed natively through Bun's
development-only JS/TS module support.

823 independent source cases: 534 accepted with exact full AST,
formatting and readback; 215 mismatches; 28 hard numeric errors and
46 hard repeated-collation errors. Full parser accepts 107 additional
outside-subset or script-context cases.

```sh
bun tools/peg-wode-sqlite-create-table/oracle.mjs .wood/reference/wode node_modules/peggy --check
tools/peg-wode-sqlite-create-table/generate.sh target/woody /tmp/create-table-generated.blood
cmp pkg/lang/sqlite/create_table/generated.blood /tmp/create-table-generated.blood
```

The exact pre-key-factor grammar and binding manifest are retained as
`pre-key-factor.peggy` and `pre-key-factor-bindings.json`. This negative
admission witness must be refused by the current generator; it is not
used as production parser source.
