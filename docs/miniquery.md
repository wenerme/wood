# MiniQuery: initial portable typed predicate frontend

`wood.lang.miniquery.parse` accepts a deliberately bounded subset of Wode MiniQuery text and lowers directly to `wood.query.expr.Expr`. The shared typed expression tree is the initial public AST for this subset; it is not a lossless syntax tree or formatter AST. Parse and evaluate independently:

```blood
let expr = wood.lang.miniquery.parse("profile.age >= 18 AND title LIKE 'x_'")?
let prepared = wood.query.eval.compile(expr)?
let matches = prepared.matches(std.json.Value.parse(r#"{"profile":{"age":33},"title":"x🌱"}"#)?)?
```

The parser package depends only on the pure expression contract; the evaluator and structured Document Query lowering need not import any text parser or generator. See `examples/miniquery` for an independently compiled example comparing both frontends using the same evaluator.

## Supported initial subset

- Boolean/NULL literals and field predicates, parentheses, NOT/`!`, AND/`&&`, OR/`||`, with Wode precedence and short-circuit evaluation. Non-boolean non-null values produce a reached evaluation error, not truthiness coercion.
- Field references using Wode ASCII identifiers and dotted paths; comparison operators `=`, `==`, `!=`, `<>`, `<`, `<=`, `>`, `>=` on scalar literals or field operands.
- `IS [NOT] NULL/TRUE/FALSE` (exact two-valued type checks), `BETWEEN`/`NOT BETWEEN` on scalar or field bounds (ordered short-circuit comparisons), literal-only `IN`/`NOT IN` (including empty and trailing-comma lists using brackets or parentheses), `LIKE`/`NOT LIKE` with string literals.
- Finite binary64 numeric literals and signs/fractions, raw single- and double-quoted strings (no escape interpretation), lowercase or uppercase reserved keywords, documented whitespace and comment syntax.

The input is limited to 64 KiB; nesting and paths to 64 steps; membership list length to 4,096. Diagnostics use UTF-8 byte offsets. The parser rejects unsupported forms rather than reinterpret them. In particular, predicate-valued operands, arithmetic, dynamic list items, containment, regular expressions, CASE, and functions are not implemented. `BETWEEN` lowering uses ordered AND of the two comparisons, preserving an unknown lower bound and skipping the upper bound after a false lower comparison. `IS TRUE/FALSE` compares the actual JSON type and exact boolean value; other values, including arrays and objects, do not equal either boolean. Keep the shared query evaluator's three-valued semantics: missing data is folded to null, SQL-style raw IN differs from null-inclusive Document Query membership, and comparison with null yields Unknown. Exact non-null scalar equality avoids coercion. See `docs/query.md` for shared evaluation limitations and portability.

## Grammar First migration boundary

Wode's canonical `packages/wener-miniquery/src/ast/parser.peggy` contains JavaScript actions, a keyword predicate and delimited repetition. Current `wood.peg` does not yet generate their typed semantic bindings. Accordingly this **handwritten bootstrap subset is not a PEG-generated parser**. It follows the pinned grammar and intentionally rejects the unimplemented forms. Preserve the public typed AST/evaluation contract while migrating recognition to a PEG-generated implementation once the backend supports equivalent semantics. Do not maintain two independently diverging language definitions.

The upstream reference is Wode revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`; its grammar blob is `6a08d3732a3ead3908cd5f7d8099400bce44aea2` and checked-in generated parser blob is `091805a9dbab608335c9ed7321c73871e5195cd3` (Peggy 5.1.1). The optional offline script imports the actual pinned generated parser and `compileExpression.ts` to construct independent semantic expectations. It executes no submitted host code and uses no provider network or third-party runtime in production. Its matrix covers 89 text queries × 38 input rows (3,382 outcomes), 13 rejected syntax cases, and six syntactically valid Wode workflows intentionally rejected by this subset. Counts measure tested cases, not full grammar coverage.

Regenerate or verify the cap-free native golden matrix using Node 24 with a checked-out pinned Wode source tree:

```sh
node tools/query-compat/miniquery-reference.mjs /path/to/wode
node tools/query-compat/miniquery-reference.mjs /path/to/wode --check
blood test pkg/lang/miniquery examples/miniquery
```

## Canonical formatting

`wood.lang.miniquery.format(expr)` accepts the shared typed expression AST and returns deterministic normalized MiniQuery text. It intentionally does not preserve comments, original spelling, quote choice, whitespace, parentheses, or native BETWEEN syntax (already lowered into two ordered comparisons). Canonical operators use `=`, `!=`, uppercase keywords, double quotes where possible, space-separated binary comparisons and parenthesized logical groups. Membership uses parentheses. Empty/all and empty/any become `TRUE`/`FALSE`, singleton groups collapse, preserving evaluation semantics. No implicit coercion is introduced.

The formatter rejects invalid or reserved field names, strings containing both quote delimiters (the source grammar does not support escapes), non-finite or non-roundtripping numeric representations, and outputs beyond the parser's source/collection/depth bounds. Finite binary64 values use the standard formatter with explicit plain-decimal expansion and a parse-back equality guard; the tested cases include maximum finite and smallest subnormal, small decimals and negative zero. This is a normalized typed AST formatter, not a lossless source formatter or a general SQL formatter. It has no evaluator or PEG dependency.

The same optional pinned reference tool imports Wode `formatQuery.ts` and checks both the actual original and canonical texts through the real Wode parser and evaluator. Only two adjustments to Wode's native AST formatting are intentional: lower BETWEEN to ordered comparisons and normalize `<>` to `!=`; enclosing groups preserve logical precedence. Native tests verify the resulting canonical string, deterministic `format(parse(format(expr)))`, and reference-equivalent original/roundtrip evaluation across the same matrix (89 × 38 × two passes). Do not infer full Wode syntax coverage from this subset.

## Distinct native Search grammar

`wood.lang.search` is the independently reusable native Wode Search syntax
package. It owns a closed typed AST and a private checked-in generated
Main parser, with no runtime dependency on the PEG compiler or query evaluator.
It accepts raw UTF-16 units explicitly, retains escaped lone surrogates and
finite binary64 bits, and exposes bounded parse errors. The handwritten
MiniQuery predicate frontend above remains distinct: native Search keywords,
mentions and ranges require explicit semantic lowering before reuse by
`wood.query.expr`. Wode wrapper shortcuts, formatter and optimizer have
not yet been ported.


The public `parse_search_units` wrapper and strict UTF-8 `parse_text`
convenience preserve the pinned Wode preprocessing and case-sensitive
plain-word fast path, tested against 309 independent wrapper input/route
cases. Raw `parse_units` remains direct Main grammar. Blood resource
limits remain explicit; Wode's JavaScript RangeError fallback is not
claimed. Formatting and optimizer behavior remain separate.

The first strict typed Search formatter returns UTF-16 Text and requires
exact typed readback. Its independent pinned Wode formatter corpus includes
168 input ASTs (154 exact admitted spellings, 11 upstream refusals,
3 syntax-changing outputs rejected) and 10 independent quote cases.
Number.spelling uses the pinned Blood shortest-roundtrip digits and
ECMAScript notation, with Wode signed-zero behavior. 4566 independently
expected finite binary64 bit vectors exercise the public API; this is not
an exhaustive proof of every possible bit pattern.
This is not a semantic-equivalence optimizer or a complete MiniQuery formatter.
See tools/peg-wode-search-format for reproducible evidence.


The bounded Search comparison normalizer independently matches 344 original
Wode optimizer direct-comparison results and 27 shape-preserving compositions
(18 intentionally differ from the whole Wode optimizer). The reference oracle
runs 17,808 original test-model meaning checks, 2,976 direct Unknown cases
and 24 SQL three-valued truth cells. It preserves noncomparison syntax and
order, does not render/reparse, and does not infer provider-specific semantics.

An experimental exact original Wode MiniQuery Value rule closure (14 rules,
11 trusted native code-site bindings) is now generated with Woody. Independent
Peggy 5.1.1 reference compares the exact complete upstream grammar with the
same unreduced closure across 481 cases (227 accepted, 254 rejected). The
tested native/WASM capture values preserve UTF-16 strings and numeric bits.
See tools/peg-wode-miniquery-value. This is an independent proof, not the
public typed MiniQuery AST or a replacement for the existing handwritten
predicate parser. The generator now admits narrow named pure plucks and
uniquely owned ZeroOrMore paths with inherited action prefixes.


The exact upstream QueryExpr/Expr wrapper fixture uses an explicitly reduced
`OrExpr = Value` dependency and agrees with full Peggy on 376 selected cases.
The independent generic named-pluck fixture checks 460 cases. Neither is full
expression coverage. The next actual Wode closure adds Values, List,
AnyValue and FunctionCall, for 18 unmodified original rules with 17 trusted
code-site bindings. Native and freestanding WASM agree with pinned Peggy
5.1.1 on all 1,017 cases (718 accepted, 299 rejected), including nested
scope, trailing delimiters, comments and rollback. Main's 45-rule closure and the full 53-rule grammar remain future work;
do not substitute the bootstrap handwritten public parser. See
tools/peg-wode-miniquery-values.


The experimental original Expr closure now preserves all 43 transitively
required Wode rules (including nested parentheses, CASE, logical,
comparison and arithmetic forms). The same 43-rule closure serves six
expression start rules; it uses 43 exact lexical bindings, not rewritten
grammar. The independently extracted Peggy 5.1.1 fixture has 327 cases
(281 accepted, 46 rejected), including 48 literal Wode test inputs. Native
and freestanding WASM execute all cases with exact normalized captures and
resource checks. The current generator accepts all bindings without any
additional admission change. This is a fixture-level parser proof, not a
replacement public typed MiniQuery AST, evaluation implementation, full
Main/QueryExpr parser or complete 53-rule grammar. See
`tools/peg-wode-miniquery-expr` for provenance and reproduction.


Two narrow generator-only admission cases support the complete upstream
53-rule syntax and 47 exact lexical sites: local named pluck in a uniquely
owned action-free label RHS, and direct ordinary labels in a syntactically
pure rule. The exact reduced AliasExpr/Exprs fixture (sole OrExpr=Value
substitution) verifies 692 selected cases against full Peggy and runs in
Native and freestanding WASM. This is not a full 53-rule semantic parser;
Main/QueryExpr and the remaining independently scoped rule hooks still need
actual end-to-end implementation and distinct oracles. Existing Expr and
Values generated outputs remain byte-identical.


The fixture-level generated implementation also includes the exact
45-rule Main closure (44 for QueryExpr) and a separate exact 53-rule full
grammar with 47 trusted lexical sites. Main and QueryExpr each execute 283
inputs (242 accepted, 41 rejected), covering all 272 earlier Expr-start
rows and wrapper-specific EOF and malformed input cases. The full grammar
fixture executes 175 independent rows, including all eight alternate rules
outside the Main closure; it preserves rule-native raw sequence output
where no semantic action is defined. Both independent Native and
freestanding WASM oracles pass. This is a meaningful grammar/semantics
fixture milestone, not exhaustive equivalence, diagnostic parity, a
production public typed AST or full evaluator/formatter replacement.


## Opt-in typed native MiniQuery AST

The public `wood.lang.miniquery.ast` preserves native Wode syntax, with
`parse_ast` and `parse_ast_units` exposing the generated Main parser through
a typed projection. `lower_predicate` explicitly converts supported predicates
to the existing `wood.query.expr` evaluator; no second evaluator or JSON
encode/decode bridge is introduced. Private generated captures and hooks
are excluded from the public AST. The grammar owns normalization (`==` to
`=`, `!` to `NOT`, preserve `<>` versus `!=`), raw UTF-16 string units,
signed zero and exact binary64 representations, and CASE absence versus
literal null. Wode syntax such as arithmetic, CASE, dynamic membership and
functions parses, but lowering refuses unsupported predicate behavior.

    let syntax = wood.lang.miniquery.parse_ast("a BETWEEN low AND high")?
    let predicate = wood.lang.miniquery.lower_predicate(syntax)?

Independent Wode 89-query x 38-row evaluator and format/reparse reference
passes both the legacy path and generated AST+lower: 3,382 original and
3,382 canonical typed outcomes. Thirteen pinned invalid inputs return
NoMatch; six valid but unsupported evaluator forms parse and explicitly fail
lowering. Independent importing Native/WASM tests also pass, imports zero.
Reproducible generation derives production sources from the exact Main
fixture, including namespace-only hook transformation, checked in native
CI. No separate runtime dependency on `wood.peg`.

**Keep legacy `parse` unchanged:** generated frame-depth accounting counts
intermediate rule/combinator calls. Default generated limits reject eight
nested parentheses and 64 repeated NOTs where legacy accepts them; both
paths accept 64 path segments and 4,096 literal membership entries and
reject the next one at different boundaries. Generated parser errors do
not invent legacy byte offsets. Native syntax AST is an additive API, not a
drop-in parser replacement. A distinct resource/diagnostic policy and
native syntax formatter are future steps; current shared predicate formatter
and evaluator remain independent.


### Measured ownership-first chain construction

The trusted hook implementation now drains owned label/tail captures and
moves same-operator children rather than explicitly cloning the accumulating
logic list at each step. Generated grammar structure and expected fixtures are
unchanged, including right-nested grouping and left-associative arithmetic.
Independent Native and freestanding verification covers 1,068 Peggy cases,
the typed evaluator matrix, and long ordered OR/arithmetic shape controls.
The exact source-only variant was measured against the prior baseline in two
counterbalanced same-host passes (1,008 raw samples): successful Native inputs
improved 1.54–2.13x, long accepted inputs 2.24–2.55x, although the reverse mixed
batch slightly regressed. This is scoped throughput evidence, not a claim
of compiler-level allocation elimination, unbounded input safety, full API
bridge latency or universal speedup. The depth and work-meter experiments
remain separate. Reproduce and inspect the raw data under
`tools/peg-wode-bench/main-profile`.


### Native typed syntax formatter

The additive `format_ast_units` returns the Wode-compatible spelling as
raw UTF-16 units. `format_ast` provides a strict UTF-8 string when the result
is representable. Canonical spacing, precedence, quoting, exact binary64
spelling and CASE field distinctions follow the pinned Wode formatter.
An independent parser readback requires exact typed AST equality rather
than silently changing meaning. Explicit errors distinguish unsupported
shapes, unrepresentable text/nonfinite numbers, changed AST and readback
resource limits. The legacy shared-predicate formatter remains unchanged.
Independent native tests exercise 550 reference inputs (543 Wode exact
roundtrips, six nonfinite refusals and one both-quote refusal) and explicit
readback limits; a caps-free importing WASM smoke verifies representative
arithmetic, CASE, and UTF-16 behavior. This is not full-corpus Wasm/browser
parity or a production parser replacement. See
`tools/miniquery-native-format` for the pinned oracle and limitations.


### Shared scalar value evaluation

`lower_expression` lowers supported native AST arithmetic, CASE,
comparison/IS and logical forms into the existing shared query `Operand`
value domain; `wood.query.eval.compile_value`, `ValueProgram.evaluate` and
`matches` reuse shared evaluator internals rather than implementing a second
MiniQuery runtime. `matches` uses strict boolean/null, not truthiness.
CASE tests use left-to-right conditions and lazy selected results, with
numeric null/error order and exact signed-zero semantics from pinned Wode.
The independent fixture compares 67 expressions as value and predicate
(134 expected outcomes); raw object/array final results are outside the
scalar-only result API, explicitly refused. Unsupported functions, standalone
lists remain outside this additive frontend; computed IN, LIKE and BETWEEN
now use the shared value evaluator. Existing `lower_predicate` and legacy formatter preserve accepted
behavior; shared predicate formatting refuses new computed operands.
Exhaustive consumers of public Operand need to handle the new variants.

Independent resource boundary control demonstrates arithmetic with 256/257
operands passes native syntax projection, 258 is rejected at projection despite
successful private capture, while equivalent flat OR passes projection and
lowering. This confirms frame depth, AST projection depth and lowering depth
are different limits; no defaults are relaxed or fake diagnostics added.
See `tools/miniquery-shared-value` and `tools/miniquery-resource-boundary`.


The computed comparison extension evaluates `IN`/`NOT IN` with ordered,
short-circuit dynamic members, empty and null subject semantics; BETWEEN
computes the subject once and evaluates its lower bound first, skipping the
upper when decisive. LIKE reuses the compiled shared pattern implementation
and explicitly rejects nontext/raw object values in the computed path.
The independently replayed Wode corpus grows from 67 to 104 source cases
(original 67 unchanged), 208 exact value/predicate results. The parser-free
portable smoke exercises lazy skip of a failing unused bound and Unicode
LIKE. Unsupported functions, standalone lists, containment and regex remain
explicit refusals. The old `lower_predicate` and canonical formatter semantics
stay separate, with the latter refusing computed expression shapes it cannot
round-trip. No runtime or parser limits are relaxed.
