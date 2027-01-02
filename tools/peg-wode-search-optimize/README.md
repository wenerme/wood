# Bounded full Search optimizer

wood.lang.search.optimize(Query, OptimizeLimits) -> Query is an opt-in
fixed-point optimizer alongside the earlier, intentionally narrower
normalize_comparisons. It follows the actual pinned Wode
optimizeSearchExpr: remove empty comments and empty/singleton groups,
remove comments from logical/NOT operands, flatten same-operator logical
lists, eliminate double NOT, toggle safe keyword and comparison negatives,
and complement ordered/equality comparisons. Preserve operator-looking
keywords and original adjacency-protected groups/comments exactly; do not
turn (a)OR b into the logical expression a OR b. Non-exact keyword
negation requires a single exact native grammar readback of the proposed
spelling, using the existing bounded formatter probe. Unsupported or
resource-exhausted probes are not mistaken for success.

This is typed syntax normalization, not a provider evaluator or conversion
to query.expr. No host effects or dependencies are required. The original
syntax-only comparison normalization remains available unchanged.
Independent and cumulative limits cap passes, original AST visits, preserved
subtree clones, value units and parse/equality work. Resource errors are
explicit; no partial fixed point is returned. The optimizer does not
claim provider semantics for keyword, mention, dates, range or match.

## Independent corpus

Use the original pinned Wode parser/wrapper, formatter, optimizer and
deepEqual already checked into the reference tools of this repository.
Their exact source hashes and provenance are recorded in
tools/peg-wode-search-normalize and tools/peg-wode-search-format.
The optional reference-only ts-pattern v5.9.2 tarball and its exact
dist/index.cjs hash are pinned there. No new production dependencies.
The oracle imports only those audited static modules, not arbitrary
runtime code. It pins Peggy 5.1.1.

    TS_PATTERN_MODULE=/path/to/verified/ts-pattern/dist/index.cjs \
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-optimize/oracle.mjs

679 exact input/output typed AST cases, including all 23 original explicit
Wode optimizer examples and their published formatted expectations,
logical combinations, adjacency/comments, generated deterministic input
fragments and 14 constructed AST shapes. The original Wode optimizer
changes 367 and leaves 312 unchanged; all expected results are idempotent
and the original input remains unchanged. 18 optimized results are not
formattable by the original Wode formatter, so expected AST comparison
does not depend on formatter round trips. The reference fixture generation
is deterministic and independently reran byte-identically, alongside the
previous 371-case comparison normalization oracle. Blood 0.0.30 scoped
check, lint (zero findings) and 31/31 native tests pass, including all 679
AST expectations and idempotence. The independent consumer exits 0; its
representative freestanding WASM module (232,492 bytes, zero imports)
returns 1 in Wasmtime 52.0.1 and Node. See receipts/verified.json.
