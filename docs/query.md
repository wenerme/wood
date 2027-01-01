# Portable query expression, document lowering and evaluation

This is the first W6 vertical slice, independent from W1–W5 PEG, MiniQuery
text parsing, grammar generation and SQL dialect work. No parser, language
runtime, JavaScript engine, host callbacks, external service, or filesystem
capability is needed by the packages.

## Package boundaries

- `wood.query.expr`: typed recursive expression/operand/scalar/path
  contracts and three-valued truth. It has no package dependencies.
- `wood.query.eval`: evaluation over a `std.json.Value` record. It uses
  the expression contract and `wood.json`, but does not depend on document
  lowering or a parser.
- `wood.query.doc`: direct JSON document-query lowering into that same
  expression model. Its convenience compile method returns a prepared
  evaluator. It depends on the expression, evaluator and JSON packages.
- `examples/query-doc`: independent Native and freestanding WASM
  consumer of all three packages.

```blood
let query = wood.json.parse(r#"{"age":{"$gte":18},"status":{"$in":["active",null]}}"#)?
let expr = wood.query.doc.lower(query)?
let predicate = wood.query.eval.compile(expr)?
let row = wood.json.parse(r#"{"age":22,"status":"active"}"#)?
assert predicate.matches(row)?
```

A caller already holding an AST can call `wood.query.eval.compile` without
document lowering. Path segments, typed operators and literal scalar values
are validated once; compilation retains the typed tree and permits repeated
evaluation. A future MiniQuery parser can lower to this representation.
The existing slice is not yet a universal SQL expression AST.

## Verified compatibility reference

Wode commit [52f5cf44](https://github.com/wenerme/wode/tree/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d),
`packages/wener-miniquery` (package metadata 1.0.1, ISC; repository root
MIT). Reviewed `src/ast/types.d.ts`, `src/ast/queryText.ts`,
`src/ast/parser.peggy`, `src/ast/Makefile` (Peggy 5.1.1),
`src/doc/{types.ts,lowerDocumentQuery.ts,documentQueryToExpr.ts,documentQuery.test.ts}`,
`src/doc/eval/compileDocumentPredicate{,.test}.ts`, and
`src/eval/{README.md,compileExpression.ts,compileExpression.test.ts,values.ts}`.
No upstream grammar or implementation is copied into these packages.

A first subset of those golden behaviors and additional edge cases is
tested natively. Developer-only `tools/query-compat/reference.mjs` runs
the exact pinned trusted Wode TypeScript document evaluator in Node 24.
It generates a deterministic 38-query × 20-record matrix of 760
match/non-match/error outcomes consumed in a Blood test. Run from the
repository root on a checkout of that exact Wode revision:

```sh
node tools/query-compat/reference.mjs /path/to/wode --check
```

Node is only an optional development reference host; normal Blood tests
use the already generated fixture and do not require Node nor Peggy.
No submitted grammar code, arbitrary callback, or text query is executed.

## Supported wire and evaluation semantics

- Object filters AND fields; nested/dotted keys address own properties.
  Field names follow pinned Wode MiniQuery identifier rules; no numeric
  array-index or expansion across list elements. Query keys sort in JS
  UTF-16 lexical order. The public expression path uses explicit segments.
- Implicit scalar equality, implicit scalar array membership; `$eq`,
  `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$nin`,
  `$exists`, `$and`, `$or`, `$nor`, `$not` (including named groups
  and field-relative operators). `$comment` and `$$` metadata ignored;
  `$$disable:true` skips its entire object. An active empty OR branch
  matches all rows; an active empty NOR branch matches none. Disabled
  branches are distinct from active empty conditions.
- Missing and explicit null are separately observable via
  `wood.query.eval.Presence`; the comparison policy folds both to SQL
  null. AND/OR/NOT preserve unknown and short-circuit. A filter accepts
  only true. Null equality and `$exists` lower to exact null tests.
- Equality does not cast types. Ordering reached for non-null operands
  accepts only two strings or two finite numbers. Unicode string order
  follows JS UTF-16 comparison for valid Unicode scalar input. Numeric
  values follow Wode's finite IEEE-754 binary64 behavior; arbitrary JSON
  integer precision is not preserved in this query evaluation model.
- Raw AST `In` follows SQL three-valued membership: nonempty unmatched
  null-containing list yields unknown. Document Query's explicit-null
  membership instead lowers to `In` and `IsNull` combined with OR
  (`$nin` uses AND with negated membership). Empty membership lists
  return false/true.
- Invalid, unknown, unsupported operators and malformed queries fail
  rather than becoming empty predicates. Duplicate query keys and
  duplicate selected row fields fail explicitly. JSON DOM depth and
  expression/path depth are bounded.

## Deliberate gaps

`$like`/`$nlike`, regex/options, `$size`, `$all`, `$text`,
arithmetic, CASE, host functions, date/bigint/undefined and custom
object/callback semantics are not yet implemented. The Wode-only JS types
and object features have no direct portable JSON representation. This
slice only validates and evaluates the implemented document/AST subset.
No claims are made about SQL dialect behavior, MiniQuery parser/formatter
coverage, column collation, or provider-specific coercion.

The baseline prepares paths and typed dispatch but performs a linear
scan for IN, materializes code-point ranks for string ordering, and
clones some JSON DOM values during path lookup; it does not claim
zero-allocation or Wode throughput equivalence. Measure hot paths before
adding prepared constant sets or a view-based evaluator. Blood 0.0.30
accepts recursive enum payloads through Vec and Box, allowing typed
ownership without an unneeded general expression VM.
