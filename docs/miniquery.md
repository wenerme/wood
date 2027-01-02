# MiniQuery: generated typed syntax and shared query evaluation

Wood has two explicit MiniQuery frontends. The **generated** native syntax
frontend parses the exact Wode Main grammar closure into
wood.lang.miniquery.ast.Expr. It supports native formatting, inspection and
scalar/predicate lowering. The **legacy** handwritten predicate frontend
remains available for compatibility; it directly emits wood.query.expr.Expr
for its smaller supported language. These are different APIs, not fallbacks
or two independent evaluator implementations.

## Woody developer workflow

    woody lang miniquery parse "CASE WHEN a > 0 THEN a*2 ELSE 0 END"
    printf '%s' '2+3*4' | woody lang miniquery parse --stdin
    woody lang miniquery fmt --frontend generated "1+2*3"
    echo '{"a":4}' | woody lang miniquery eval --frontend generated --mode scalar --query "CASE WHEN a > 0 THEN a*2 ELSE 0 END" --input -
    echo '{"age":20}' | woody lang miniquery eval --frontend generated --mode predicate --query "age >= 18" --input -

Parse always uses the generated AST and emits versioned
wood.miniquery.ast/1 JSON. Text is a strict UTF-8 string or an explicit
UTF-16 unit array. Number nodes have decimal binary64 bits as a string
and a JSON numeric value for finite values (null for overflow, with bits
still exact). CASE absence differs from an explicit literal NULL. This
is a semantic syntax AST, not original source spelling or a Wode JSON
wire alias. CLI stdin is strict UTF-8; a raw malformed UTF-16 source can
still be passed through the public unit API.

Generated formatting uses format_ast (strict UTF-8); no legacy fallback.
Generated evaluation lowers native syntax into wood.query.expr.Operand,
then compiles with wood.query.eval.compile_value. Scalar mode produces
a typed JSON value (kind/value, decimal exact number bits when numeric);
it does not coerce object/array results into scalars. Predicate mode calls
the strict three-valued ValueProgram.truth: true, false, and unknown remain
distinct, and nonboolean/non-null values fail. Both legacy and generated
predicate mode emit {"matches":true|false,"truth":"true"|"false"|"unknown"}.
Normal false or unknown is not a process error. Invalid options, parse,
lower, compile, input, evaluate and encode/format failures are JSON diagnostics
on stderr with exit 2 and no stdout. The legacy frontend remains the default
for fmt/eval; explicitly select generated for the new workflow. Legacy mode
does not support scalar evaluation.

## Public library contracts

    let syntax = wood.lang.miniquery.parse_ast("CASE WHEN a > 0 THEN a*2 ELSE 0 END")?
    let operand = wood.lang.miniquery.lower_expression(syntax)?
    let program = wood.query.eval.compile_value(operand)?
    let row = std.json.Value.parse(r#"{"a":4}"#)?
    let result = program.evaluate(row)? // Number(8.0)

The generated frontend exposes parse_ast_units for lossless UTF-16 input
and bounded AstLimits. Private generated captures and reviewed trusted hooks
are excluded from the public semantic AST. All 45 Main closure rules are
unchanged upstream grammar descriptions. The grammar normalizes == to = and
! to NOT, preserves <> vs !=, raw UTF-16 string units, signed zero, finite
and nonfinite binary64 bits, and explicit CASE/ELSE structure. No runtime
dependency on wood.peg, Node.js or JavaScript execution exists.

format_ast_units emits the canonical pinned Wode spelling as UTF-16.
format_ast emits strict UTF-8 if representable. Exact typed AST readback
guards canonical formatting against semantic drift. Explicit refusals cover
nonfinite numbers, unrepresentable text, unsupported string shapes,
changed AST and resource limits. Independent fixtures exercise 550 inputs
(543 Wode exact roundtrips, six nonfinite refusals, one both-quote refusal).
See tools/miniquery-native-format.

lower_expression handles arithmetic, CASE, basic comparisons, IS, logical
operators, IN (including dynamic items), BETWEEN, LIKE, LENGTH, collections
as subexpressions and containment @>/<@. It reuses shared query evaluation,
not a second runtime. LENGTH is the only builtin. Custom functions and
regex evaluation are explicit refusals. Raw object/array final scalar API
results are rejected (NonScalar), and nonboolean predicates are rejected
(NonBoolean). Null/missing behavior, left-to-right error order, lazy CASE,
short-circuit predicates, numeric and Unicode behavior are checked against
actual pinned Wode. The independent shared value corpus contains 180 regular
source cases x two results (360 expectations), plus three raw UTF-16
compatibility controls. See tools/miniquery-shared-value. No provider calls.

lower_predicate is the earlier deliberately smaller direct predicate
conversion. It remains available for callers wanting the existing shared
predicate domain. The legacy parse/format APIs and lower_predicate preserve
their old supported syntax and error behavior. Initial supported operations:
boolean/NULL, field paths, standard comparisons, IS NULL/TRUE/FALSE,
literal membership, LIKE and BETWEEN; no arithmetic, CASE, dynamic list
items, containment, regex or functions. Its formatter canonicalizes shared
expression structures and explicitly refuses new computed shapes it cannot
round-trip. The evaluator and Document Query package do not import any
text parser or generator.

## Difference and resource policy

Legacy parser input is limited to 64 KiB, nesting and path length to 64,
membership to 4096. Legacy parse diagnostics have UTF-8 byte offsets.
Generated parser has distinct bounds: up to 1,048,576 UTF-16 code units,
1,000,000 recognition steps, and 256 generated recognition frames. Typed
AST projection, formatter readback and lowering have independent limits.
They are not legacy byte offsets or nesting counters. Generated default
limits reject eight nested parentheses and 64 repeated NOT expressions
where legacy predicate evaluation accepts both; legacy formatting itself
rejects the 64-NOT tree. No synthetic byte offsets or relaxed limits.
Inputs with 256/257 flat arithmetic operands pass projection; 258 fails
at projection, despite successful private capture. Equivalent flat OR
passes projection and lowering. See tools/miniquery-resource-boundary.

## Reproducible compatibility evidence

Pinned Wode revision 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d, grammar
blob 6a08d3732a3ead3908cd5f7d8099400bce44aea2, generated parser blob
091805a9dbab608335c9ed7321c73871e5195cd3 (Peggy 5.1.1).

The original legacy/refined predicate contract covers 89 text queries x 38
rows (3382 original and 3382 canonical outcomes), 13 rejected syntax cases,
and six syntactically valid Wode workflows explicitly refused by that
smaller evaluator. Independent generated Main/QueryExpr fixtures each
exercise 283 inputs (242 accepted, 41 rejected); full53 alternate-start
fixture exercises 175 rows. The earlier Value14, Values18, Expr43 and
bounded named-pluck closure evidence remains in tools/peg-wode-miniquery-*;
those are intermediate historical milestones, not current public coverage
limits. Both native and freestanding representative consumers are verified.

The actual Woody CLI differential gate reads the pinned Main and shared-value
corpora and imports only the pinned original Wode parser/formatter:
283 Main inputs, 240 exact typed AST successes, 41 expected syntax rejects,
two invalid UTF-16 inputs excluded from UTF-8 CLI transport (tested by
public unit API). Generated formatting returns 239 exact Wode spellings and
one expected refusal on the 240 admitted sources. Legacy fmt accepted 109
and rejected 172 of the 281 representable inputs (not a legacy syntax-only
count). Generated scalar and predicate CLI modes independently pass all
180 expected results each. Receipt records exact differences and deep
resource controls, including legacy compatibility. Reproduce:

    node tools/woody-lang-miniquery/oracle.mjs target/woody /path/to/pinned-wode /tmp/miniquery-cli.json
    node tools/query-compat/miniquery-reference.mjs /path/to/pinned-wode --check
    node tools/miniquery-shared-value/oracle.mjs /path/to/pinned-wode --check
    blood test pkg/lang/miniquery pkg/query/eval apps/woody

The prior measured chain ownership optimization and keyword table work
remain scoped performance evidence under tools/peg-wode-bench/main-profile:
successful Native inputs improved 1.54–2.13x, long accepted inputs 2.24–2.55x
in the ownership A/B experiment; the reverse mixed batch regressed slightly.
This is not universal throughput, whole CLI launch latency, or a browser
benchmark. Exact raw samples and counterbalanced runs remain archived.

## Separate native Search syntax

wood.lang.search is an independently reusable generated typed syntax
package, not MiniQuery or a generic predicate evaluator. Its raw UTF16 parser
and Wode wrapper preprocessing are separately verified (309 wrapper cases).
Strict typed formatting has independent 168 AST cases, 10 quote cases,
4566 finite binary64 bit vectors. Comparison-only normalization remains
available (371 reference cases and 17808 original test-model checks).
The bounded full fixed-point optimizer has 679 exact upstream AST cases
including 23 original examples. It preserves operator adjacency, handles
comments/groups, logical flattening and safe keyword/NOT toggles; no
provider matching semantics or generic query lowering is inferred. See
tools/peg-wode-search-{format,normalize,optimize} and [Woody](woody.md).
