# Grammar First

Grammar and language infrastructure is a long-term independent foundation.
Use Peggy **5.1.1** as the initial compatibility baseline, not a Peggy-like
alternative. Study the actual [pinned grammar](https://github.com/peggyjs/peggy/blob/v5.1.1/src/parser.pegjs)
and tests, along with Wode MiniQuery and representative real grammar files.
Record exact upstream revisions and licensing when incorporating material.

Separate typed grammar AST/source spans, syntax parser, semantic checker,
deterministic formatter, target-specific compiler/generator, minimal generated
parser runtime, and concrete language AST/parser/semantics. Initial bootstrap
parsing may be handwritten; self-hosting is later. Keep portable components
capability-free. Grammar validation/parsing/formatting never execute embedded
host code. Preserve original code block text and spans for inspection; predicates,
dynamic repetitions and unsupported actions must produce explicit diagnostics
at recognition/generation boundaries, not be silently ignored.

Compatibility evidence is independent for syntax, AST, semantic checks,
formatting, generation, runtime matching, actions, multiple files and
Unicode/location behavior. Use the official pinned reference and real corpus,
with trusted offline paired fixtures. Byte offsets and UTF-16 offsets differ.
Measure large grammar/compile/parse behavior rather than splitting packages
speculatively.

## Milestones

- W0: Woody migration and old functionality regression.
- W1: pinned Peggy corpus, source/diagnostic semantics and typed grammar AST.
- W2: actual bootstrap grammar parser compatible with real Wode grammars;
  Woody inspection and check commands once working.
- W3: checking, deterministic formatting, and multi-file semantics.
- W4: standalone native and WebAssembly Blood-generated parsers and typed
  semantic bindings; JavaScript actions are not executed during ordinary checks.
- W5: MiniQuery native syntax and evaluation checked against Wode fixtures.
- W6: reusable query expression and Document Query evaluation, independent of PEG.
- W7/W8: additional dialects/backends, self-hosting and browser tooling.

MiniQuery and Document Query share evaluation only where semantics are the same.
Structured query documents lower directly to typed expressions; avoid a text
render/reparse round trip. Preserve missing/null, typed operators, short-circuit
and explicit functions. SQL translation is future, parameterized and dialect
aware, not arbitrary host execution. Do not create empty packages or declare
unimplemented commands merely to match the proposed roadmap.

Schema First, Service First, Library First, Blood First and native/WASM work
continue independently.

## Pinned research baseline

Peggy 5.1.1 release commit b4014fd62ce8ba46866bb19a648b09fceb91f8cd (MIT,
Copyright 2010–2025 The Peggy AUTHORS). Its canonical grammar is
src/parser.pegjs (blob f595e627cb1329da4fe89d7df7c936aa2724caae), and the
generated grammar-description parser is lib/parser.js (blob
7170350632c02f6c0755bfd4e9c7836cc8d7f1a6). The source and official tests
determine precedence and structural syntax; no code copied into this repo.

The pinned [Wode grammar corpus](../fixtures/peg/wode-grammar-corpus.json)
records 20 actual sources from Wode revision
52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d. The official grammar parser accepted
20/20 independently, covering 1,269 rules, 1,133 action nodes, 77 positive and
5 negative semantic predicates, and 101 repeated nodes. This is upstream
grammar *syntax* evidence only, not a claim that Wood can parse them yet.
PostgreSQL/SQLite source sets are multi-file grammar entry points and require
a later reference/linking pass.

Important pinned behavior: CodeBlock is recursive raw balanced braces, not an
arbitrary JavaScript lexer. Even braces inside strings/comments are counted.
Never execute code while parsing it. Peggy position offsets/columns count
UTF-16 code units; line increases only on LF in the pinned position implementation.
Raw source spans in Wood use UTF-8 bytes. Preserve escaped lone surrogates as
explicit UTF-16 units or diagnose if unsupported; never silently substitute U+FFFD.
Exact and range repetitions differ structurally, omitted bounds have dedicated
semantics, and max below min may parse syntactically before semantic validation.

Optional differential reference (requires external pinned Peggy source checkout
and matching Wode source checkout):

    just peg-reference /path/to/wode /path/to/peggy

The reference script verifies both official parser and each corpus source Git
blob before parsing. It is a development-only oracle, not a runtime dependency.
It does not invoke Peggy generate or run grammar semantics. Wode root MIT license
(blob ce7636ddffb77cf07edef64bb6bcae142d6867ff) is Copyright (c) 2020 陈杨文.
No Wode grammar source is independently copied by this inventory.

W6 has an independently usable [query foundation](query.md): typed expression
contract, portable compiled evaluation and direct Document Query lowering.
This can progress without a MiniQuery text parser, avoiding any parser generator
dependency at runtime. Only the documented tested operator subset is implemented.

## Bootstrap parser milestone

The initial handwritten portable grammar parser now covers ordered choices,
sequences, labels/pluck, named rules, grouping, text capture, lookahead,
optional/repetition including bounded and delimited forms, literals/classes,
opaque initializers/actions/predicates and source spans. It retains exact UTF-16
units and raw code text. Import declarations are accepted as source syntax; Unicode property escape
validation and non-ASCII identifiers, and repetition values above 2^53−1,
are explicit limitations. Pinned reserved labels and plucking directly on
semantic predicates are diagnosed during syntax parsing. The source is bounded
and recursive depth is checked; no embedded host code is executed.

Native Woody AST inspection and syntax check are working. No full Peggy
validation, formatter, generator or generated-parser behavior is claimed.
The independent freestanding smoke uses the same parser and source index.

For the pinned 20-file Wode corpus, the native syntax AST comparison now
checks rule names, ordered expression tree shape, literal UTF-16 units,
class/range flags, exact repetition bounds/delimiter, label/pick data,
initializer and action/predicate code text, and source-span conversion.
It independently verifies the upstream Git blobs and runs Peggy's exact
grammar-description parser only. Reproduce with:

    just peg-native /path/to/wode /path/to/peggy

The initial isolated native result was 20/20, 1,269 rules, 16,312
expression nodes and 22,207 span comparisons. This is evidence for the
actual corpus, not a general Peggy completeness percentage. Semantic validation, generation and runtime parity are separate evidence dimensions (see below).

### W3/W4 incremental scope

The local semantic checker is a distinct layer over the typed AST. It diagnoses
duplicate/undefined rule names, local import binding and namespace conflicts, zero-width left
recursion and potentially non-consuming unbounded repetition; finite repetition
warnings and an explicit bounded analysis budget are separate. Reserved labels,
duplicate labels through inherited branch/wrapper scopes and plucking with
action blocks are checked using the pinned Peggy label passes as a reference.
Host code is never executed. Wood deliberately diagnoses duplicate `__proto__`
labels rather than copying Peggy’s plain-JavaScript-object environment quirk.
Reproduce scoped diagnostics and UTF-8 spans against pinned passes using
`node scripts/check-peg-label-reference.mjs target/woody /path/to/peggy`.
Local `Grammar.link()` resolves direct imported aliases (default/named/rename) and wildcard namespace references to an import declaration index and optional exported start rule without loading or executing any module. It reports duplicate module aliases separately from local rule conflicts and preserves import source spans. Imports remain conservatively non-consuming for repetition/recursion analysis. `woody peg check` marks external resolution as required for grammars with imports. Reproduce import AST and local link diagnostics with `node scripts/check-peg-import-reference.mjs target/woody /path/to/peggy`. Full validation, external module loading/ABI, export checks and multi-source grammar linking remain incomplete; a successful local check is not complete Peggy admission.

The source-preserving formatter normalizes safe ASCII whitespace around
rule-definition equals and ordered-choice separators, with deterministic
top-level multiline choice indentation. Comments, Unicode trivia, line
endings, literal contents, embedded code and grouping are preserved. The
header-only API remains available; `woody peg fmt` uses `format_grammar`.
This is not a full grammar pretty-printer. Independent Peggy checks retain
all 20 pinned Wode syntax ASTs and restore 51 deliberately perturbed gaps in
17 files byte-for-byte; see [formatter evidence](../tools/peg-format/README.md).

The action-free [Blood recognizer generator](../tools/peg-generator/README.md)
uses the typed grammar and local semantic checks, emits standalone source, and
explicitly rejects imports, unsupported code and recognition semantics. The first
generated package has no PEG runtime or external dependency. It recognizes
UTF-16 input without constructing semantic result values; full captures,
typed action bindings, target coverage, and full parser diagnostics are later work.
The bounded recognition API handles explicit start-rule admission, input, step,
and depth limits and distinguishes resource faults from rejection. The
[standalone capture backend](../tools/peg-capture/README.md) preserves nested
arrays, UTF-16 text, null and undefined for the implemented action-free
subset; 132 independent pinned Peggy result cases are checked. Unbound host action execution, dynamic semantic bounds and external import execution are not implemented.
No arbitrary grammar actions are executed.

Use `woody peg generate --capture` for result-capturing source. Repeat
`--start-rule` to admit named roots in default order. See the
[recognition-only baseline](../tools/peg-bench/README.md) and the more
comparable [typed capture benchmark](../tools/peg-capture-bench/README.md).
Two actual runtime orders show no stable accepted-only native speedup over
Node; both preserve exact value shapes. Mixed failures still differ in
exception construction, and neither is a claim of full parser performance.
MiniQuery currently uses a [typed bootstrap subset](miniquery.md) and shares
the existing query expression evaluator. It is not yet generated from PEG.


The standalone generator now supports independently verified
[character classes](../tools/peg-class/README.md) and
[static delimited repetition](../tools/peg-delimited/README.md).
Class coverage includes UTF-16/non-BMP/lone surrogate behaviour and a bounded
ASCII case-fold subset; unsupported full Unicode case folding and ambiguous
Peggy optimizer interactions fail closed. Delimited repetition preserves
greedy matching, tentative pair rollback, item-only captures and explicit
resource errors. The original recognition and capture benchmark artifacts are
unchanged and regenerate byte-identically. These extensions are not a claim
of JavaScript action compatibility.


The optional [capture profiling receipt](../tools/peg-capture-profile/README.md)
finds excess sequence collector construction on failed alternatives. An
[isolated deferral experiment](../tools/peg-capture-opt/README.md) preserves
all 132 exact result and resource-threshold comparisons and reduces executed
list construction sites, but noisy paired timings and a negative public
allocator probe do not establish heap savings or a stable throughput gain.
The production generator remains unchanged by that experiment.


A separate explicit [bound parser prototype](../tools/peg-semantic/README.md)
admits a small subset of action and semantic-predicate sites only when a
trusted Blood hook name, source span, kind and exact opaque body are bound.
The generated package owns a typed capture result and supplies its hook
functions independently. Missing, stale and unsupported bindings fail closed;
runtime hook failure is distinct from parse rejection. No JavaScript action
code is interpreted or executed. Label-value scope and dynamic repetition
bounds remain unsupported by this prototype. Existing action-free generated
APIs and all four prior snapshots remain unchanged.

The broader same-result [class and static-delimiter benchmark](../tools/peg-broader-bench/README.md)
records two measured runtime orders, three workload groups and exact current
source provenance. Native is faster than Node Peggy for the accepted cases
in these two small suites, but the observed rates are not a general
performance guarantee. Actual host interoperation per query and generated
MiniQuery semantics are separate future measurements.


Version-2 scoped bindings support direct named action children and semantic
predicates that consume a supported lexical prefix. Each manifest declares
the exact expected label order, with explicit rejection of unsupported
nesting, direct action pluck and shared ownership. A narrow local anonymous
pluck inside a uniquely owned direct named group/repetition is supported. The first [real Wode rule-family proof](../tools/peg-wode-string/README.md)
uses an unchanged 719-byte five-rule string/escape closure from the pinned
Search grammar, separately compiled Blood hooks and 475 independent Peggy
cases. This is not a claim that the complete Wode MiniQuery grammar is
generated or supported.

The [per-query freestanding bridge](../tools/peg-query-browser/README.md)
moves raw UTF-16 through a bounded explicit ABI and returns tagged captures
encoded by Blood. The Node/Bun whole-call benchmark includes allocation,
copy, capture, encoding, decoding and cleanup; its ~30 microsecond accepted
median is distinct from guest-internal kernel timing. Hosted browser
verification is an independent gate.


The [Wode logical-rule slices](../tools/peg-wode-logic/README.md) use
the original OrExpr/AndExpr rules and lexical dependencies with an explicitly
reduced NotExpr leaf. Independent Peggy logical object values are normalized
to the typed tagged tree for 184 comparisons. This tests the local-pluck
value semantics, not complete original Search parsing or an unrestricted
object result type.


The [Wode boundary rule proof](../tools/peg-wode-boundary/README.md)
adds a narrowly inherited lexical prefix to grouped sequence/choice
predicates under a direct action child. It preserves exact visible label
contracts and PEG rollback; nested new labels, shared/ambiguous paths and
unsupported wrappers are rejected. The fixture contains exact upstream
Item/GroupItem boundary alternatives and explicitly reduced known Expr
dependencies, with normalized known object shapes, not a full Search parser.


An optional [reusable query workspace experiment](../tools/peg-query-workspace/README.md)
owns fixed host input/output buffers with explicit close and passes the same
values and error tests as the fresh bridge. It eliminates per-query host
allocation calls at the cost of retained capacity; paired Node/Bun timing
did not establish a stable speedup. The default fresh-allocation API
remains unchanged.


The [Wode SQLite keyword proof](../tools/peg-wode-keywords/README.md)
admits ASCII-pattern insensitive literals with Peggy exact original-width
UTF-16 substring lowercase semantics, including Kelvin sign matching k.
The generator rejects unsupported non-ASCII patterns and potentially
ambiguous singleton-literal optimizer merges rather than approximating
recognition. The fixture reuses exact pinned Wode keyword rule slices and
compares 782 independent Peggy tagged results; it does not implement a
complete SQLite grammar.

The [Wode PostgreSQL quoted-rule proof](../tools/peg-wode-nested/README.md)
admits nested actions only on uniquely owned captured alternatives, groups
or repetitions whose inherited visible label prefix is provably empty.
The inner action's own direct local labels and predicates are independently
validated. Nonempty preceding lexical labels, ambiguous ownership and
unbound actions remain explicitly rejected. Exact PostgreSQL quoted
identifier and string rule slices and synthetic fault controls are checked
against 383 independent Peggy cases; none implies a complete SQL grammar.

The [Wode Search Main closure](../tools/peg-wode-search-main/README.md)
uses uniquely owned action-free anonymous plucks outside any bound action
without changing capture emission. Named or ambiguously shared picks
remain unsupported. Main/Items/Item/GroupItems/GroupItem/EmptyGroup/Comment
and whitespace are exact pinned Wode rules, with only Expr deliberately
reduced. The fixture compares 528 independent Peggy normalized outcomes
and verifies ECMAScript trimming for all BMP units.

The [integrated Wode Search boolean/keyword closure](../tools/peg-wode-search-full/README.md)
reuses the same generator without a new runtime feature. Exact pinned
Main/Item, boolean precedence, parentheses, keyword/bare and quoted string
rules are preserved; only ComparisonExpr is explicitly reduced to
KeywordExpr. There are 607 independently compared cases, including 30
actual upstream Wode expected-value cases. Whole field-comparison, range,
and remaining full MiniQuery syntax are not yet claimed.

The [Wode Search comparison-closure proof](../tools/peg-wode-comparison/README.md)
adds only the explicit borrowed inherited-label prefix case for nested
actions, with separately owned local labels. Exact Wode ComparisonExpr and
its field/mention/identifier rules are preserved; textual value/range
dependencies remain explicitly reduced. The fixture checks 878 paired
Peggy results including 35 independent Wode expectation cases, plus rollback,
typed hook faults and resource controls. Existing V2 output snapshots remain
byte-identical.

An independent [Wode number-rule proof](../tools/peg-wode-number/README.md)
checks standard Blood decimal-to-f64 conversion against exact ECMAScript
Number bit patterns and Wode string fallback semantics (486 cases, including
signed zero, midpoint rounding, subnormal and overflow). It does not
introduce a separate parser or imply arbitrary-precision decimal equivalence.

The [complete pinned Wode Search grammar rule closure](../tools/peg-wode-search-grammar/README.md)
now preserves the entire original rule section without reduced or synthetic
rules, with 54 explicitly bound trusted semantic sites. There are 1,256
independent Peggy paired captures and 75 distinct original Wode expected
values. Numeric bits, open ranges, dates, whitespace and known objects
are normalized without changing recognition. This is the exact grammar
rule closure, not yet the public typed Search parser, wrapper fast paths,
optimizer, formatter or the entire independent Peggy language surface.

The public `wood.lang.search` package uses a checked-in Main-only generated
parser with a private capture/projection boundary. Its closed typed AST,
exact UTF-16 text and finite binary64 values, and bounded `parse_units`
entry point are independently consumed without a runtime PEG compiler
dependency. Seventy-five pinned original Wode typed AST goldens provide
separate evidence from grammar capture tests. The Wode wrapper, formatting,
optimization, and optional query lowering are not implicitly provided.

The [typed Search host bridge](../examples/search-query-browser/README.md)
shares the existing v1 UTF-16 transport while calling the Main-only typed
package and encoding exact normalized results in Blood. It is verified
against 512 accepted Main cases, with fixed 64 KiB output capacity and
explicit resource errors in fresh and reused host modes. Hosted browser
execution is a separate gate; kernel throughput and end-to-end host
latency remain distinct measurements.

The first exact unreduced Wode MiniQuery Value closure is available as a
separate generated example: 14 rules, 11 trusted bindings, 481 independent
Peggy cases. It does not rewrite full expression dependencies or execute
JavaScript. Named-pluck and nested inherited action support are further
milestones for the original QueryExpr/Expr closure.

The [ordered multi-source bundle](../tools/peg-bundle/README.md) independently
parses each named source, links the ordered rule graph, and maps diagnostics
back to original source coordinates. Four actual Wode PostgreSQL/SQLite
profiles have exact structural counts against Peggy; this does not claim
SQL parser code generation. A separate action-free three-source fixture
generates standalone Native/WASM code and passes 29 independent matching
cases. Bundle imports and executable host semantics are explicitly refused
for generation.

Woody exposes the explicit ordered bundle API through
`woody peg bundle check FILE...` and
`woody peg bundle generate --capture --start-rule Main FILE...`.
Original source coordinates are preserved for diagnostics; only explicit
bounded regular files are admitted. Single-source commands remain unchanged.
See [bundle CLI evidence](../tools/peg-bundle-cli/README.md) for the four
actual Wode profiles, generated-source identity and negative controls.

The [direct parser-module export plan](../tools/peg-module/README.md)
resolves explicit supplied UTF-16 module identities and ordered exports
against used local/named/renamed/wildcard references with source spans.
It never loads a module or executes imported parser code. Nested imports
are explicitly refused and this is not executable module generation.

The first SQLite lexical slice is [parameter tokens](../tools/peg-wode-sqlite-parameter/README.md).
The exact action-free two-rule Wode closure generates a portable typed
lexer facade, with 589 independent Peggy captures (272 accepted, 317
rejected), raw UTF-16 preservation, and a Native/WASM importing smoke.
This is a lexer component, not a complete SQLite parser.

The independent [SQLite trivia recognizer](../tools/peg-wode-sqlite-trivia/README.md)
uses the five exact action-free Wode rules for nullable/nonempty trivia,
whitespace and line/block comments. 616 inputs across five entry rules
produce 3,080 verified Peggy outcomes, including the upstream EOF and
UTF-16 boundaries. Native and portable importing consumers execute the
generated code; this remains a lexical slice.

The [PostgreSQL numeric/integer/dollar-tag closure](../tools/peg-wode-pg-number/README.md)
now admits a narrowly proven inverted-class optimizer barrier. The exact
seven-rule action-free closure previously failed the conservative generator
guard. It now generates and executes 753 independent Peggy recognition
and capture cases; ten unsafe/unknown optimizer controls remain refused.
Native and freestanding WASM run the standalone generated source. This
is not a complete SQL lexer or parser.

[SQLite string values](../tools/peg-wode-sqlite-string/README.md) preserve the
original Wode single-quote rule and its audited quote-doubling semantic
action through an explicitly bound scoped Blood hook, without executing
JavaScript. 822 independent Peggy cases include exact decoded UTF-16,
malformed strings and resource refusal. This is a lexical value component.

The [PostgreSQL trivia and newline continuation closure](../tools/peg-wode-pg-trivia/README.md)
reuses five exact Wode rules, including recursive block comments and
line-comment-only newline continuation. A narrowly proven sequence
barrier admits the previously refused choice without broadening unknown
Unicode semantics. 300 independent tagged capture cases, eight preserved
unsafe guard refusals and byte-identical prior numeric generation are
verified; the standalone Native/WASM parser is a lexical slice only.

[SQLite identifiers](../tools/peg-wode-sqlite-identifier/README.md) preserve the
four-rule original closure through five reviewed semantic actions and one
predicate. Independent Peggy comparison covers 1,272 cases, including
reserved words, quoting and exact decoded UTF-16. Native and freestanding
WASM importing consumers execute this lexical component.

[PostgreSQL lexical facade](../tools/peg-wode-pg-lex/README.md) exposes eight
verified starts for numeric tokens, dollar tags, whitespace and continuation
trivia through a capability-free standalone package. Its independently
generated reference includes 1,053 outcomes; there is no runtime dependency
on the PEG compiler and no claim of full SQL recognition.

[PostgreSQL lexical names](../tools/peg-wode-pg-identifier/README.md) extend
the public standalone facade with bare and quoted identifiers and labels.
Six original rules and three explicitly reviewed semantic bindings preserve
decoded source semantics through 2,112 independent Peggy cases; Native and
freestanding WASM consumers execute the generated core. This slice does
not decide SQL reserved-word context or implement the full dialect.

[SQLite numeric tokens](../tools/peg-wode-sqlite-number/README.md) use
five original rules and a reviewed numeric validation action. All 963
independent cases match Peggy, including 228 accepted raw decimal/hex
lexemes, 631 syntax rejections and 104 semantic errors (with original
error precedence). Native and WASM consumers preserve source spelling
without floating-point conversion. This is not SignedNumber or a SQL parser.

[PostgreSQL single-quoted strings](../tools/peg-wode-pg-string/README.md)
reproduce the original single rule and two reviewed actions across 829
independent decoded UTF-16 cases. They admit bounded native/WASM
consumers, but not the larger string_literal closure, whose dynamic
repetition and tag predicates remain explicitly unsupported.

[SQLite blob and date/time keyword tokens](../tools/peg-wode-sqlite-literal/README.md)
preserve the three pinned rules and the one reviewed blob action, including
the original hex spelling and optional UTF-16 span. 707 inputs across three
modes produce 2,121 independently verified outcomes; native and
freestanding WASM consumers agree. CURRENT_DATE/TIME/TIMESTAMP are tokens,
not clock access or SQL evaluation.

[SQLite signed numeric tokens](../tools/peg-wode-sqlite-signed-number/README.md)
reuse the number parser's dual-start generated source while preserving the
ordinary unsigned entry. The sign and raw magnitude are retained with Wode
trivia behavior: 2,231 independently verified signed cases plus the original
963 unsigned cases; both Native and freestanding consumers passed.

[PostgreSQL dynamic repetition design](../tools/peg-wode-pg-dynamic/README.md)
records the exact seven-rule string_literal closure, 230 independent Peggy
cases and 44 controls. Two generator blockers are demonstrated: dynamic
counts and semantic predicates nested inside text captures. This is reference
evidence and a bounded design, not an admitted generated parser.

[Scoped exact dynamic count](../tools/peg-exact-count/README.md) now has
a deliberately narrow V3 typed binding and a generated no-dependency
standalone parser. All 35 independent Peggy reference cases agree;
bounded native error controls verify count precharge, oversized counts,
and missing hook results without falling back. Thirty-two previously
generated fixtures remain byte-identical; the later SignedNumber dual-start
fixture also regenerates byte-identically through both existing entry scripts.
This does not admit arbitrary
JavaScript coercion or nested inherited predicates (D2), nor the full
PostgreSQL string_literal closure.

[SQLite object and name paths](../tools/peg-wode-sqlite-name-path/README.md)
share the original Identifier generator with four starts and unchanged
default semantics. 3,525 independent Peggy outcomes and the existing
1,272 identifier cases preserve quoted names, path order and exact
component limits. Both the old and new standalone Native/WASM
consumers pass, and D1 Woody regenerates the same source. This component
does not resolve or execute SQL.

[Checked scoped text predicates (V4)](../tools/peg-checked-text/README.md)
now admit the exact seven-rule PostgreSQL string_literal closure through
explicit native checked bindings. The standalone generated parser matches
230 pinned Peggy cases (135 accepted, 95 refused), including decoded
UTF-16, and its separate failure fixture proves checked hook errors are
not ordinary false predicates or backtracking. Shared work limits cover
tag comparison and text capture; prior 34 generation checks remain
byte-identical. Both standalone programs execute in Native/WASM.
This is a bounded compatibility component, not a full PostgreSQL parser
or arbitrary JavaScript action executor.

[Public PostgreSQL string literals](../tools/peg-wode-pg-string-literal/README.md)
combine standard quoted and dollar-quoted forms in the same generated
dual-start runtime, retaining the existing simple entry point as default.
The exact 829 simple and 230 full independent cases agree; two generation
entry points reproduce the same bytes, and Native/freestanding consumers
execute without importing PEG. In the measured smoke the old simple
WASM consumer grows only 10 bytes, not a general binary-size guarantee.

[SQLite type names](../tools/peg-wode-sqlite-type-name/README.md) extend
the existing generator to six starts with the exact twenty-rule closure
and 14 reviewed semantic bindings. The typed facade preserves raw source
where Wode does and separately provides canonical UTF-16 formatting.
1,558 independent Peggy cases and the prior four name/numeric consumers
pass; both previous Woody and V4 generation remain exact. The measured
name-path WASM smoke grows from 70,613 to 96,496 bytes after adding the
shared TypeName dispatch; the separate Identifier smoke is unchanged
within one byte. This is a specific binary-size regression to investigate,
not a general compiler or application performance claim.

[PostgreSQL lexical operators](../tools/peg-wode-pg-operator/README.md)
preserve nine original Wode rules and six typed starts with narrowly
reviewed constant/predicate/action bindings. The 3,756 independent Peggy
cases cover comment breaks, sign endings, the 63-unit limit and comparison
normalization, with all earlier lexical references unchanged. Standalone
Native/WASM consumers use no PEG runtime dependency. This is not SQL
expression parsing or a precedence model.

Opt-in private static start entries now avoid linking all start rules
through a runtime selector for the measured SQLite facades. The
[static-start receipt](../tools/peg-wode-sqlite-type-name/static-starts-receipt.json)
records same-toolchain, same-flag A/B binaries: NamePath 96,496 → 70,499
bytes (-26.94%), TypeName 102,429 → 87,462 (-14.61%); Identifier,
Number and SignedNumber are byte-identical. 480 direct/dynamic
capture/error/limit controls agree, all five consumer WASMs run, and
45 existing no-flag generated outputs remain byte-identical. These
measurements concern binary size, not runtime throughput or universal
dead-code elimination.

[PostgreSQL qualified-name lexical components](../tools/peg-wode-pg-qualified/README.md)
add the five exact upstream starts using fifteen original rules and explicit
keyword-class and action bindings. 4,660 independent Peggy cases verify
acceptance, refusal, quoting, comments and ordered decoded UTF-16 parts;
all previous lexical references and default no-flag generated source
remain exact. Independent Native/WASM consumers execute without a PEG
runtime dependency. This does not implement SQL statement parsing.

[SQLite scalar subset](../tools/peg-wode-sqlite-scalar/README.md) unifies
already canonical literal/parameter lexemes in a typed value envelope
and adds only the original action-free NULL recognizer. The explicitly
scoped independent Peggy oracle checks 2,676 outcomes, with 1,784
Native envelope/location-mode cases and all prior lexical regressions.
No signed expression, boolean, clock, SQL execution or full PrimaryExpr
support is implied.

[Search's opt-in full optimizer](../tools/peg-wode-search-optimize/README.md)
matches 679 independently evaluated pinned Wode AST cases (including
unformattable outputs), with bounded fixed-point, grouping/comment
removal, same-operator flattening and guarded comparison/keyword toggles.
Existing shape-preserving comparison normalization remains separate and
its 371-case oracle is unchanged. The representative importing Native
and freestanding WASM consumer executes the optimized AST contract; this
does not imply provider query execution or evaluation semantics.
