# SQLite DDL statement subset

Pinned Wode `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, Peggy 5.1.1.
This covers the exact DdlDrop rule (TABLE, INDEX, VIEW, TRIGGER, IF EXISTS,
qualified name) and the six non-ADD alternatives of DdlAlterAction under
DdlAlterTable (rename table/column, drop constraint/column, set/drop NOT
NULL, including conflict disposition). All retained alternative source
text/order and original action bodies are recorded in origin.json.
The two omitted ADD branches transitively require the full expression
grammar; they are explicitly unsupported, not claimed invalid SQLite.
No CREATE or other statement family, outer script trivia, or semicolon
is accepted here. Wode's supported grammar includes version-specific
DDL syntax; this syntax AST does not determine database availability,
permissions, or whether the statement is executable. No SQL is executed.

Typed AST retains every field of the selected Wode nodes including
optional root/nested action locations measured in UTF-16 code units.
Canonical formatting reuses the shared identifier formatter and
preserves quote and case. UTF-16 preserves lone surrogate names and
strict UTF-8 conversion refuses them.

The fixed, audited reference executes only pinned grammar/helper source.
1609 independent corpus cases (806 accepted with AST/format/readback,
803 non-matching inputs including explicit out-of-scope ADD cases).

```sh
node tools/peg-wode-sqlite-ddl/oracle.mjs .wood/reference/wode node_modules/peggy --check
tools/peg-wode-sqlite-ddl/generate.sh target/woody /tmp/ddl-generated.blood
cmp pkg/lang/sqlite/ddl/generated.blood /tmp/ddl-generated.blood
```

The separately pinned actual full Wode generated parser and full DDL
formatter are also checked using Bun (development-only):

```sh
bun tools/peg-wode-sqlite-ddl/full-reference.mjs .wood/reference/wode
```

All 806 subset-accepted cases match the original full parser AST and
formatter exactly. Of the 803 subset non-matches, the full parser rejects
797 and accepts 6 outside this intentionally bounded interface; the
three ADD examples are confirmed as actual AddColumn/AddCheck ASTs.
