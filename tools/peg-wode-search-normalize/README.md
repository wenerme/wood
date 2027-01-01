# Bounded Wode comparison-normalization slice

The pinned Wode source is revision
52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d:
- packages/wener-miniquery/src/search/optimizeSearchExpr.ts, blob
  0b5dae3db1eb5d0463f300af85af7b55084e80d7.
- packages/wener-utils/src/langs/deepEqual.ts, blob
  af19bbc4c9d2857c2ee20b0c16f2a2fb0a7194f2.
- original search.test.ts SQL-like *test model* slice [13697,15397),
  blob 44c78b2c41a6ee56426e8a1c1e70211a36980b4e.

prepare-reference.mjs verifies exact hashes, strips TypeScript types,
and injects the pinned actual parser, formatter and deepEqual into
static reference modules; no arbitrary runtime source evaluation.
The original test model slice is also verified against its source blob.
The exact original optimizer, not a handwritten complement reference,
produces direct comparison-chain results.

    node tools/peg-wode-search-normalize/prepare-reference.mjs /path/to/pinned/search.test.ts
    TS_PATTERN_MODULE=/path/to/verified/ts-pattern/dist/index.cjs \
      PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-normalize/oracle.mjs

## Public slice

normalize_comparisons(Query, NormalizeLimits) -> Query applies
Wode's comparison NEGATE table eq/ne, gt/lte, gte/lt and direct NOT
parity through a comparison-only chain. Typed mention eq/ne is also
complemented. Match, mention qualifier and range have no complement
and retain/toggle the negative flag as the original optimizer does.
All field, literal, date, range, optional flags and UTF-16 values are
preserved. The original input is read-only.

Enclosing parentheses/group, logical lists and their operator/order,
keyword and comment nodes, and NOT chains ending in non-comparisons
are preserved exactly. No render/reparse, group unwrapping, keyword
toggle, comment deletion, flattening, De Morgan, full optimizer,
provider-specific meaning, or query.expr lowering.

Bounds count original AST node visits and cloned UTF-16 value units,
check nesting depth, and fail explicitly on exhaustion. Chain parity
is computed in one traversal; non-comparison chains are restored
without redoing normalization.

## Independent reference

371 input/expected typed AST cases:
- 344 direct comparison-only queries and NOT chains match the *full*
  actual Wode optimizer exactly on the admitted subset.
- 27 deliberately shape-preserving cases compose actual Wode optimizer
  results only for each direct comparison chain; 18 are intentionally
  different from the *full* optimizer because this pass does not
  flatten, unwrap or rewrite keywords/comments.
- 17,808 original Wode test-model meaning checks on the original 48
  toy documents (words set, x numeric, y string), 2,976 direct
  unknown checks, and 24 SQL three-valued abstract truth-table checks.
- Exact input values and typed syntax, not rendered strings, are
  compared and idempotence is checked.

The original Wode test evaluator is intentionally a test model, not a
production Search evaluator: it maps non-x fields to y, defines match
as equality and uses an unknown result for incomparable ordering.
It does not establish provider matching, date, range or field path
semantics. No generic Search-to-MiniQuery adapter is inferred from it.
Wood query.expr/sql evaluator has its own explicit null/missing and
incomparable-value rules, and a future lowering must declare policy.

Verified pinned Blood 0.0.30: check/lint0, Search package 21/21 and public consumer 5/5 native tests. Optimized native execution exits 0; freestanding wasm32-unknown-unknown Wasmtime export returns 1 with zero imports. All 371 independent normalization cases and prior typed Search fixtures pass.
