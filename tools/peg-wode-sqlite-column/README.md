# SQLite bounded column definitions

Pinned Wode revision 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d and Peggy 5.1.1.
The original DdlColumnDefinition, six of eight DdlColumnConstraint
alternatives, and four of five DdlDefault alternatives are retained.
CHECK, generated columns, and parenthesized default expressions are
explicitly unsupported until the full expression implementation exists.
The original action for the boolean NOT NULL/NULL flag is twice nested
inside an inherited action. Current Woody rejects it (diagnostic
nested action inherits an unsupported lexical scope, original UTF8
span 590..616), so the exact subchoice is factored into one synthetic
helper rule without outer label references. Original rules, retained and
omitted spans, and the helper transformation are in origin.json.
Both the unfactored and factored grammars are checked independently
against each other and the original full Wode parser.

Typed AST reuses the shared identifier, TypeName, signed number, scalar
literal, DDL conflict, and REFERENCES libraries. Raw source projections
for TypeName and REFERENCES are decoded once by their verified parsers;
foreign-key and literal locations are rebased into the column source.
The hard numeric semantic width error remains distinct from mismatch.
Formatting uses the actual Wode rules, source-preserving type names,
and UTF-16 locations. This is isolated column syntax, not SQL execution,
a complete CREATE TABLE grammar, or database schema validation.

The independent Bun reference evaluates fixed pinned Peggy source,
compares the original and factored grammar outcomes, then compares each
accepted AST and formatted output with the actual committed full Wode
parser/formatter on an inert CREATE TABLE wrapper. 1004 inputs:
719 accepted with exact AST/format/readback, 186 nonmatches, 99 numeric
semantic errors; the full context accepts 57 outside-subset cases.

```sh
bun tools/peg-wode-sqlite-column/oracle.mjs .wood/reference/wode node_modules/peggy --check
tools/peg-wode-sqlite-column/generate.sh target/woody /tmp/column-generated.blood
cmp pkg/lang/sqlite/column/generated.blood /tmp/column-generated.blood
```

The original reduced rule and its exact attempted binding manifest are
retained as `original-reduced.peggy` and `original-refused-bindings.json`.
They are negative generator admission evidence, not production parser
sources. The current generator must refuse that original shape rather
than silently drop its nested semantics.
