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
It generates a deterministic 47-query × 26-record matrix of 1,222
match/non-match/error outcomes consumed in a Blood test. It also generates
a separate 80-pattern × 48-string valid Unicode LIKE corpus (3,840
comparisons): pinned Wode and an independent bounded dynamic-programming
reference agree on each before writing the fixture. Run from the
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
  `$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$nin`, `$like`, `$nlike`,
  `$exists`, `$size`, `$all`, `$and`, `$or`, `$nor`, `$not` (including named groups
  and field-relative operators). `$comment` and `$$` metadata ignored;
  `$$disable:true` skips its entire object. An active empty OR branch
  matches all rows; an active empty NOR branch matches none. Disabled
  branches are distinct from active empty conditions.
- `$size` lowers directly to `LENGTH(field) = n` with a non-negative finite
  integer literal, matching Wode's binary64 integer contract. Arrays count
  elements; strings count Unicode code points; missing/NULL propagate and
  reached invalid operand types fail. `$all` lowers to shared set containment
  with a literal collection, including NULL members, duplicate-insensitive
  matching and strict scalar types. Nested non-scalar members fail even when
  the required list is empty or another member is absent.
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

## Prepared LIKE patterns

`wood.query.expr.Expr.Like` preserves the literal pattern and negation,
rather than evaluating a pattern operand per row. `wood.query.eval.compile`
prepares and deduplicates each distinct pattern once in its own lookup.
`wood.query.eval.LikePattern.compile(pattern)` and `.matches(value)`
can also be used independently of predicate compilation.

- LIKE is case-sensitive; backslash is an ordinary literal and there is
  no escape character. Percent matches zero or more Unicode scalar
  values; underscore matches one (not a UTF-16 unit or grapheme cluster).
  Missing and null produce unknown; a reached non-string operand errors.
- Exact patterns compare strings directly. Percent-only wildcard patterns
  use anchored prefix/suffix and KMP substring runs, including long
  repeated prefixes; matching cannot overlap anchored ends.
- Mixed wildcard patterns collapse adjacent percent tokens and extend the
  last percent on failure, walking UTF-8 scalar boundaries without
  materializing each row's code points. The pinned Wode work budget
  (65,536 + four times the UTF-16 input units and collapsed token count)
  produces typed `LikeWorkLimit` rather than a misleading mismatch.
- No regex engine, custom host matcher or arbitrary execution is involved.
  This is the pinned Wode LIKE/NOT LIKE subset, not a guarantee of any SQL
  dialect's escape/collation behavior. The direct pattern corpus excludes
  lone JavaScript surrogate units: the portable library uses valid UTF-8.

## Deliberate gaps

Regex/options, `$text`, date/bigint/undefined and custom
object/callback semantics are not yet implemented in Document Query. It does
not add arithmetic or CASE as document operators; those belong to the shared
value expression model and native MiniQuery frontend. The Wode-only JS types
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

### Predicate context and exact boolean tests

The shared `Expr.TruthValue` accepts bool or NULL as logical operands. Other reached values produce a typed error rather than coercing truthiness. `Expr.IsBoolean` is an exact, two-valued test of the JSON type and boolean value; an object, array, number, string, missing field or null is neither true nor false. Negation reverses that exact test. These contracts also support the MiniQuery frontend: see [MiniQuery](miniquery.md).


## Shared scalar expressions

`wood.query.expr.Operand` includes typed computed arithmetic, CASE and
predicate-valued operands, compiled with `wood.query.eval.compile_value`.
The existing predicate evaluator and shared field resolution remain the
implementation boundary. `ValueProgram.evaluate` returns a scalar;
`matches` wraps strict boolean/null predicate semantics. The program is
portable and parser-independent; the `examples/shared-value` importer
exercises direct construction and execution without a parser dependency.
The MiniQuery native AST offers separate opt-in lowering via
`lower_expression`; legacy `lower_predicate` is unchanged. Raw final arrays
and objects, arbitrary functions and other unsupported value constructs
fail explicitly. There is no universal dynamic runtime or new host effect.


Computed membership/bounds share the same scalar evaluator: `DynamicIn`
checks members lazily in order, `Between` evaluates a single subject and
lower-first bounds, and computed LIKE uses the existing prepared pattern and
strict typed input. Existing static membership and legacy predicate forms
remain supported. The shared value layer also has typed LENGTH, collection
subexpressions and containment; final array/object results remain outside the
scalar result contract. See the independent 180-case Wode value fixture for
reference results and explicit limitations.


## Direct Document Query collection reference

`tools/query-compat/document-collections.mjs` executes the pinned Wode direct
lowering, expression and predicate implementations with verified runtime source
blob identities. It generates 31 queries × 35 JSON records × two independently
observed results (truth and matches), plus 21 invalid-query rejections. It
covers `$size`/`$all`, NULL, nested/dotted paths, named/relative groups, metadata,
short-circuit, literal validation, index threshold and exact error domains.

```sh
node tools/query-compat/document-collections.mjs /path/to/wode --check
```

The original 47×26 fixture is unchanged. No parser/runtime callbacks or new
package dependencies are introduced. The legacy canonical MiniQuery formatter
is intentionally not extended to the new computed operands. Actual verification with Blood 0.0.30 (#b47e811c), source base 2b6a2aab:
check accepted, lint zero findings; Document Query Native 7/7, shared eval
16/16, separate parser-free importing example 2/2. The new fixture has
JSON SHA-256 `bb5749c8d6ac0b31cbfc78c3d5b9c24056258830a66b3844498ba990fcfcf116`
and Blood SHA-256 `a6817160b08f391d0765989e2d64c115c1fa76d7a77cbc2bdcabaaae1247361b`.
The freestanding release `wasm32-unknown-unknown` importing example is
296,222 bytes, SHA-256 `3315bbb6506729f530c612749f19a556bc4c0b73a672046b73b152705fd22f70`;
zero imports, Wasmtime 52.0.1 and Node WebAssembly both returned 1. This
executes direct `$all`, `$size`, missing/NULL and Unicode length alongside
prior document operations; the complete 31×35 matrix was executed in Native,
not full corpus WASM or hosted browser. No throughput measurement performed.


## Ordered document condition extraction

`wood.query.doc.conditions(value)` exposes an ordered list of top-level
shared `Expr` values for inspection/composition. Implicit nested field
objects (including field operator objects) expand into separate conditions;
explicit logical operators stay one condition, though internal grouping is
not promised to reproduce Wode's text-normalized shape. No implicit AND
wrapper is returned; empty/disabled conditions are omitted. The legacy root
list form is accepted by `conditions` only and retains the source list order;
`lower` and `compile` keep their existing object-filter API and AST construction
policy. All paths reuse the same sorted-key traversal and field/operator
lowering, rather than formatting and reparsing or implementing a second
runtime. For Wode value-mode error semantics, wrap an extracted condition in
an existing `Operand.Predicate` and compile it through `compile_value`:

```blood
let clauses = wood.query.doc.conditions(query)?
let program = wood.query.eval.compile_value(.Predicate{expression:Box.new(clauses[0].clone())})?
```

The natural shared `Expr` remains available for inspection. Calling the
older `wood.query.eval.compile` is still supported, but preserves its
legacy direct-field error domains. Actual verification initially exposed a
raw array ordering comparison: Wode returns Incomparable, legacy direct
predicate compilation returns NonScalar. The reference matrix uses the
explicit value-mode path, not mapped/normalized errors. A separate test
asserts both error contracts remain distinct.

Pinned Wode skips a disabled `$text` in a logical query object (root or a
field-relative logical group) before checking path/options/callback. Direct
field operator `$text` remains unsupported even when disabled, as verified
against Wode; active `$text` remains an explicit error with no callback
execution. The lowering context distinguishes a query object from a direct
field operator object even at the same path. This narrow parity fix does not
introduce search semantics or a general host plugin mechanism.

`tools/query-compat/document-conditions.mjs` executes both actual Wode public
`documentQueryConditions` and lower-level `lowerDocumentQueryConditions`, then
compiles/evaluates each returned condition against the same JSON rows. It
verifies ordered per-condition results and count, not textual formatting or
identical internal AST grouping. Both Wode paths agree. 32 query shapes yield
55 conditions × 25 rows × two outcomes (2,750 truth and predicate checks),
plus 13 invalid rejections. Fixture JSON SHA-256
`719a2f1494c4eedd1ed5ce28f0c134125023ba595af06013ff9ce774e4f13208`,
Blood SHA-256 `102e2898167547e618c9621664d42e85f8d91603a08b5ff4e221c576842af22c`.
`node tools/query-compat/document-conditions.mjs /path/to/pinned/wode --check`
regenerates both exactly. The previous document collection and baseline
fixtures are unchanged. The separate query-doc consumer includes ordered
condition inspection. Actual validation with pinned Blood 0.0.30
(#b47e811c), source base 3ae49f1: check accepted, lint zero findings;
Document Query Native 12/12 (all 2,750 exact outcomes and 13 invalid
rejections, legacy/direct distinction tests, prior matrices), shared eval
16/16, independent query-doc consumer 3/3. Final freestanding release
`wasm32-unknown-unknown` example 303,049 bytes, SHA-256
`3ba1cb7ef9f9a363165bbd3c92e667c5a3240d5758b2375df6909cba9ed927ab`,
zero imports, Wasmtime 52.0.1 and Node WebAssembly both returned 1. Representative
condition extraction plus prior doc queries execute without the parser;
the complete oracle matrix was Native-only, not full corpus WASM or hosted
browser. No timing claimed.

## Optional Document Query → MiniQuery text bridge

`wood.query.doc.miniquery` is an optional integration package, not a dependency
of the portable document/IR/evaluator packages. It depends on `wood.query.doc`,
`wood.query.expr` and `wood.lang.miniquery`; the existing document and language
packages do not acquire a runtime dependency on one another. The nested physical
package keeps parser and native formatter dependencies out of callers that
only evaluate documents.

```blood
let query = wood.json.parse(r#"[{"z":1},{"tags":{"$all":["a",null],"$size":2}}]"#)?
let text = wood.query.doc.miniquery.format_conditions(query)?
// ["z = 1", "tags @> [\"a\", NULL]", "LENGTH(tags) = 2"]
```

This corresponds to Wode `formatDocumentQuery`, which returns an ordered
list of condition strings rather than a combined AND expression. The bridge
uses direct `wood.query.doc.conditions` lowering, then a local text-facing
normalization of implicit/explicit same-op AND/OR children. Recursively flatten
same-op groups without reordering leaves, preserving Wode's canonical logical
layout while leaving evaluator-facing ASTs unchanged. The existing native
MiniQuery shared projector/formatter guarantees the admitted syntax shape via
strict readback. No text rendering/reparsing is used to implement document
lowering itself. The API returns zero strings for empty/disabled conditions;
legacy root-list order is preserved. Errors distinguish document lowering,
native projection/formatting, and local normalization limits. Failure of any
condition refuses the whole operation: no partial string list or weaker
formatting fallback. Active `$text`, host callbacks, regex, unrepresentable
values and the existing parser/formatter resource boundaries remain explicit
refusals. The local normalization has depth64/work65,536 per condition;
these are logical limits, not a physical resource-safety proof.

Independent actual Wode `formatDocumentQuery`, `documentQueryConditions`,
formatter and parser (pinned runtime Git blobs) produce 74 distinct document
inputs, 100 ordered canonical strings, 32 invalid query controls, and one
separate deep condition/resource-limit probe. All Wode condition strings
parse back to the exact Wode text-normalized AST. The source corpus combines
the prior Document Query collection and condition fixtures with explicit
nested AND/OR, null-inclusive membership and NOT/NOR normalization cases.
Existing document fixtures are unchanged. JSON SHA-256
`165f238a20c0f9c4dff95d4baea07d777e361edab49db5dd407a6c1272879ac3`;
Blood fixture SHA-256 `c07eb405190d8ffe5efbe93c8ac21bf91e7ad657f5c89f6b5c566382e5f2f015`.

```sh
node tools/query-compat/document-format.mjs /path/to/pinned/wode --check
```

The independent `examples/query-doc-miniquery` consumer imports only the
optional bridge and JSON. The existing parser-free query-doc example and
package requirements stay unchanged. Actual verification with pinned Blood
0.0.30 (#b47e811c), source base 43deea8: check accepted, lint zero findings;
bridge Native 3/3 (100 exact ordered strings, 32 query rejections and a
verified actual native readback resource limit refusing the whole result),
parser-free Document Query Native 12/12, independent bridge example Native
1/1. Nested package source isolation was confirmed by compilation: the
parent document package and language package manifests and parent lowerer
were byte-identical to the input checkout. Same-op flattening borrows the
original group tree directly into owned output (rather than build/move
intermediate groups), and the compiler accepts its ownership conventions.

Final freestanding release `wasm32-unknown-unknown` importer 480,666 bytes,
SHA-256 `1eb8242184aee65eed84f805b141843d925bcca49f6c819158ae432f96fcefa9`,
zero imports, Wasmtime 52.0.1 and Node WebAssembly both returned 1. Representative
ordered root-list conditions, `$all`/`$size` and same-op nested AND formatting
are exercised. The full 74-input fixture was Native-only, not complete
corpus WASM or hosted browser. No performance timing was performed.


## Direct field path and logical query-context compatibility

Shared `Path` segments are literal own-property keys; an explicit segment
`"a.b"` is one key, distinct from `["a", "b"]`. Numeric-looking keys and
Unicode strings are admitted by the shared programmatic API, independently
of the more restricted MiniQuery/document identifier syntax. A nested array
is never traversed by index or by `length`; reading that array itself retains
its raw value for LENGTH/containment/type-aware predicates. Missing (including
an intermediate null/non-object) and terminal explicit NULL remain distinct
in `resolve`, and fold to NULL only when evaluated. Inherited prototype
properties are not read. JSON own properties named `constructor`, `__proto__`
or `hasOwnProperty` are ordinary keys, not dynamic object behavior. Selected
duplicate fields are explicitly refused; unselected duplicate keys do not
change an own-key lookup. Empty paths/segments and paths over 64 components
remain explicit typed refusals.

`tools/query-compat/path-context.mjs` invokes pinned Wode `compileExpression`
and `compilePredicate` on programmatically constructed reference paths, with
verified runtime blobs and plain JSON rows. An independent own-key walk
checks presence and its collapsed value against actual Wode ref evaluation.
The generated matrix covers 17 paths ×17 rows (289 cells), including dotted
keys, numeric keys vs arrays, nested null, Unicode, own vs inherited
prototype-looking keys, final raw arrays/objects and LENGTH. Wood checks raw
presence/value, scalar evaluation, strict match wrapping, LENGTH and exact
IS NULL/TRUE/FALSE. Wode does not expose a distinct presence result; that
component checks Wood's stronger explicit presence API. The same oracle
executes 12 logical search-context documents ×12 rows ×truth/matches (288
outcomes) and 6 actual rejection controls, with Wode condition counts. It
proves the disabled group-context search behavior without calling any
callback. Previous fixtures remain unchanged.

```sh
node tools/query-compat/path-context.mjs /path/to/pinned/wode --check
```

JSON SHA-256 `6b48d0664f70bcf0274f4227a210f82d97430aa0d04b0acc418677e5886ee40b`,
path fixture `5901680a8a0587623001452abe50abcd06d50321788466c7d6c43710471566d8`,
context fixture `79a2ba15c0ee65ac3280fd14f76ee668c54b8b6e217e230804cec343d6816700`.
Actual validation on pinned Blood 0.0.30 (#b47e811c), source base 538f54b:
check accepted, lint zero findings; shared evaluator Native 18/18 (all 289
path cells × seven presence/value/predicate/length/type checks, plus invalid
path and selected duplicate controls), Document Query 14/14 (288 exact
reference truth/match outcomes, condition counts and 6 rejected inputs,
legacy reference suites), optional formatting bridge 3/3, independent
parser-free query-doc consumer 4/4. Only the document lowering context
implementation changes; the shared field reader/evaluator implementation and
legacy comparison error domains remain untouched. No new wrapper, parser
dependency, callback, regex or host capability is introduced.

Final freestanding `wasm32-unknown-unknown` query-doc importer 341,176 bytes,
SHA-256 `9dd0621c726124916d4168ca96fae3e0f5eaad93bdafa1d625105fb0bdad1d50`,
zero imports, Wasmtime 52.0.1 and Node WebAssembly both returned 1. Actual
portable smoke covers literal dotted vs nested field keys, own `__proto__`,
array no-traversal and the disabled relative logical search group, alongside
prior document operations. Complete path/context reference matrix ran Native,
not full corpus WASM or hosted browser. No throughput timing claimed.
