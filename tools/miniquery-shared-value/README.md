# Shared value expression semantics reference

The original `Expr` predicate contracts and `lower_predicate` entry point
remain unchanged for the existing supported subset. The shared `Operand`
contract now includes computed values, and the existing `wood.query.eval`
evaluator is extended instead of introducing a second MiniQuery evaluator.

This fixture executes trusted, exact Wode `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`
parser.js, compileExpression.ts, values.ts and like.ts with their pinned blob
identities recorded in cases.json. It uses ordinary deterministic JSON rows,
no accessors, custom functions, regex hooks or arbitrary executable inputs.

```
node tools/miniquery-shared-value/oracle.mjs /path/to/pinned/wode --check
```

67 original source expressions, each evaluated both as a value and a
predicate. Values preserve exact binary64 bits including negative zero;
errors distinguish compile and evaluate phases. Fixture SHA-256
`e16dd58433a4d9ebfdfd4c6827ddeba33af4f975d11f7880f46b7d138f83736b`.
Generated Blood fixtures SHA-256
`44416890edf347501ca59f4dc056f13613f54ef5d14575cfdfd8b8817effc228`.
The two raw final-result examples intentionally record Wode's array/object
return behavior, but are outside the proposed initial scalar-result API.

## Semantics that must survive lowering

- Arithmetic is binary64, finite inputs and finite result only, no string or
  boolean coercion. Division/remainder by zero is an explicit error, as is
  overflow. Remainder follows JavaScript truncation toward zero including
  negative zero (compiler-native `%` proven in Blood 0.0.30).
- Both operands evaluate left-to-right before the null check; coercion happens
  after that check. `NULL + "x"` and `NULL + rowArray` return null, but
  `NULL + (1/0)` and `NULL = (1/0)` raise an arithmetic error. The same holds
  when an unknown result is on the right. No speculative eagerness or skipping
  computed errors is allowed in the name of preserving SQL-style NULL.
- Simple CASE evaluates its subject exactly once, then WHEN expressions in
  order using nullable, type-strict equality. NULL does not equal NULL.
  Searched CASE evaluates WHEN with strict Boolean-or-NULL truth. Only TRUE
  selects the branch; unmatched/null WHEN continue. THEN/ELSE are lazy; no
  matched condition and no ELSE returns null. A later WHEN is not evaluated
  after a match. All branches must be structurally validated before execution;
  unsupported functions or nonfinite literal values in otherwise unreachable
  branches fail at compile time (Wood may reject at typed lowering instead,
  but never silently execute a program with invalid literal/schema).
- Predicate wrapping accepts only Boolean/NULL, and keeps only true. Numeric
  or string CASE results are not truthy. Raw row fields may be object/array;
  do not prematurely coerce these to scalar before NULL handling or IS TRUE /
  IS NULL. Existing portable scalar output need not expose arbitrary raw
  documents; explicit unsupported/non-scalar result is acceptable for those
  documented initial limits, but predicate wrapping should retain strict truth.
- Do not generalize this fixture to custom functions, dynamic membership,
  containment or proper regex capability. Those need independent semantics.

## Implementation

The existing predicate-specific `Expr` sum is unchanged; `Operand` has
small recursive value variants that reuse it for boolean-producing
subexpressions:

- `Arithmetic`: operator, boxed left/right operands;
- `Predicate`: boxed existing `Expr` (boolean or NULL result);
- `SearchedCase`: ordered branches (existing Expr condition, Operand result),
  optional boxed fallback;
- `SimpleCase`: one boxed subject, ordered Operand WHEN/result pairs, optional
  boxed fallback.

Mutual recursion through Box and finite f64 remainder were verified with the
pinned compiler. `compile_value` checks structure and literals in every
branch before execution, including unreachable branches. A private raw-row
or scalar read representation preserves IS NULL/TRUE and nullable comparison
behavior without JSON re-encoding. Value-mode comparison reads both operands
left-to-right before null checks. Legacy direct field/literal predicate
comparison retains its existing shortcut and duplicate-field behavior.
Computed predicates use the same internal truth evaluator.

Public usage:

```
let native = wood.lang.miniquery.parse_ast("CASE WHEN a > 0 THEN a*2 ELSE 0 END")?
let operand = wood.lang.miniquery.lower_expression(native)?
let program = wood.query.eval.compile_value(operand)?
let row = std.json.Value.parse(r#"{"a": 4}"#)?
let value = program.evaluate(row)? // Scalar.Number(8.0)
```

`ValueProgram.matches` performs strict boolean/NULL predicate wrapping,
not JavaScript truthiness. Construct `Operand` directly to consume the same
implementation without either MiniQuery or PEG. See the independent example
`examples/shared-value`.

`lower_expression` is opt-in: arithmetic, CASE, basic comparisons, IS,
logical operators, and unary NOT. Unsupported functions, standalone lists,
LIKE/IN/BETWEEN and remaining computed comparison operators fail explicitly
in this initial frontend. The existing `lower_predicate` accepts its original
LIKE, IN and BETWEEN predicate subset and continues to reject arithmetic and
CASE. The shared canonical predicate formatter explicitly refuses new computed
operands (`ComputedOperand`); the native typed AST formatter already supports
native arithmetic/CASE syntax and remains unchanged. The public Operand enum
has additive variants, so existing exhaustive consumer matches must handle them.

Typed-value compilation supports depth 64, while the native frontend adds a
65,536-unit lowering work budget; neither is a proven physical stack or heap
safety guarantee. The directly constructed caller-owned value tree has no
additional aggregate-width limit beyond its typed compile depth. Retain
existing recognition and projection limits independently.

Known intentional differences: raw object/array final results are explicitly
`NonScalar` on the public scalar-only evaluation API; predicate wrapping on
those values reports `NonBoolean`. Nonfinite literals and unsupported functions
are rejected during typed lowering rather than Wode compileExpression, before
execution in either case. No new function/regex/containment/dynamic membership
implementation or external host capability is introduced. This is not a
claim of complete Wode evaluation compatibility.

## Actual verification

Blood 0.0.30 (#b47e811c), source base cd78a4d. Scoped check/lint clean;
Native MiniQuery 20/20 including all 134 reference expectations, explicit
computed formatter refusal; shared eval 12/12 including direct construction
checks for invalid unreachable literal/empty CASE and computed predicate
error order; Document Query 5/5; independent parser-free example 1/1.
Pinned Wode `--check` regenerates both JSON and Blood fixtures byte-identically.
No native parser or generated hooks were modified. The native formatter
implementation remains unchanged. The actual freestanding example verifies
a representative parser-free shared value workflow, not all 67 source
fixtures in WASM or a hosted browser. No performance timing was performed.

Final freestanding `wasm32-unknown-unknown` release importer: 119,152 bytes,
SHA-256 `6280658c3c138715713099b45b4825c78b90e6ef293aa67c722383df33847a1e`;
zero imports, Wasmtime 52.0.1 and Node WebAssembly each returned 1. The smoke
executes arithmetic, CASE lazy fallback, strict predicate and signed-zero
remainder, without any parser dependency.

## Computed comparison extension

The previously verified independent fixture included 67 source cases and 134
value/predicate outputs. The extension increases it to 104 cases and 208
outputs (original 67 rows unchanged), with 37 actual Wode source cases for
computed membership, bounds and LIKE. Regeneration is byte-identical:

- JSON SHA-256 `ad96870066228d4f541901f93884b33d7dc9b25e1751a7561b65cfb128c5b735`.
- Blood fixture SHA-256 `f72f18065a435e11ff7fb7605d78d7f5ca34dff5b1a374c2716d9faa7f7e2095`.

The new `Expr.DynamicIn` represents mixed literal/ref membership and reads its
subject once. Empty list does not evaluate the subject; null subject skips
members; members are evaluated in order, stopping on first equal scalar;
NULL member without match produces unknown. Constant literal lists keep the
existing `Expr.In` representation. The native frontend retains its 4096
membership limit and charges each list item to the lowering work budget.

`Expr.Between` computes its subject once and resolves the lower bound before
the upper; a lower comparison that decisively excludes the subject skips
upper bound evaluation. If lower is unknown, upper may still decisively
exclude; otherwise unknown is retained. Reuse shared `read_compare` for each
comparison, preserving exact scalar/nullable/ordering behavior. Preserve old
`lower_predicate` BETWEEN normalization and predicate implementation.

Computed LIKE reuses the existing compiled LikePattern and work budget; raw
arrays/objects and nontext values are typed LikeOperand failures. NULL matches
remain unknown. Preserve legacy direct-field failure behavior in the older
predicate path. Unpaired UTF-16 pattern/text is still outside the shared
UTF-8 scalar representation (explicit refusal at lowering for literal input).

`lower_expression` now admits native IN/NOT IN, BETWEEN/NOT BETWEEN and
LIKE/NOT LIKE in addition to previous scalar operations. Functions, standalone
lists, containment, regex, and other unimplemented features remain explicit
refusals. The shared canonical formatter refuses DynamicIn and Between rather
than implying round-trip support in the older predicate parser; use the
native AST formatter for syntax. The existing public Expr enum now has two
more exhaustive-match cases. No existing parser/resource limits are changed.

Actual verification on Blood 0.0.30 (#b47e811c), source base 53d42604:
check accepted, lint zero findings, Native MiniQuery 23/23 (all 208 reference
expectations plus explicit legacy formatter refusal), shared eval 13/13
(including direct computed compile validation for unreachable invalid
members/bounds), Document Query 5/5, parser-free importing example 1/1.
Final freestanding `wasm32-unknown-unknown` release importer 163,640 bytes,
SHA-256 `18f2374a49deb363d1c08fb9b158ffd6280caa025b690330fe6409c423005cf9`;
zero imports, Wasmtime 52.0.1 and Node WebAssembly returned 1. It exercises
lazy dynamic membership and bounds (deliberate skipped division by zero),
Unicode LIKE in addition to prior arithmetic, CASE and signed-zero remainder.
No complete 104-case WASM or hosted browser evidence and no performance timing.
Original 67 Wode rows remain unchanged.

## LENGTH built-in extension

Wode's only built-in function in the pinned evaluator is `LENGTH`; function
names match ASCII case-insensitively. The shared expression model introduces
a typed one-operand `Operand.Length`, not a dynamic function registry. The
new native lowering maps LENGTH only, checks all arguments before name and
arity recognition (as Wode compiles arguments first), and rejects zero or
multiple arguments as InvalidShape. Unknown names remain Unsupported; the
legacy predicate lowering and shared canonical formatter retain their existing
restrictions. No parser changes or new capabilities are introduced.

Actual pinned Wode semantics: NULL/missing propagates; text counts Unicode
code points, not UTF-8 bytes, UTF-16 code units or grapheme clusters; arrays
count elements without validating or traversing members (including nested
objects/arrays and null). Other input domains fail explicitly, no coercion.
A numeric LENGTH result is not a boolean predicate. Arity is a pre-execution
error even in unreachable branches, while an operand type error is lazy.
The private existing `ReadValue` keeps raw row arrays available without
converting them into the public scalar output domain. Valid UTF-8 string
iteration uses the standard Blood `chars()` iterator. Lone UTF-16 units
remain an intentional incompatibility at typed scalar lowering (the native
AST still preserves them); the oracle separately records Wode success on
isolated high/low and mixed invalid UTF-16 inputs and generates a raw unit
fixture for Wood's explicit `UnrepresentableText` refusal.

The former 104 cases are byte-semantically unchanged. New independent Wode
source cases: 29, for a total of 133 regular source expressions × value and
predicate results (266 expectations), plus three explicit raw-UTF16
compatibility-boundary cases. JSON SHA-256
`32f08724ed7f507d66c291f226838dc597c0b3dab515669a607bda6752d85475`;
generated Blood SHA-256
`fd72da7c15a305a73c5db77e4ca33a737de628e514bb590f156673c599ed6795`.
Oracle --check reproduces both. The parser-free shared-value importing example
is extended with raw nested-array and Unicode-text length checks.
Actual validation on pinned Blood 0.0.30 (#b47e811c), source base 423f1298:
check accepted, lint zero findings, Native MiniQuery 25/25 (all 266 reference
expectations and three raw UTF16 refusals, explicit legacy interface refusal),
shared eval 14/14 (including direct typed LENGTH invalid operand
compile validation), Document Query 5/5, parser-free importing example 1/1.
No parser/resource limits or native formatter implementation changed.
Final freestanding `wasm32-unknown-unknown` release importer: 167,425 bytes,
SHA-256 `a8360d312a00f515b8cfd7e2ff8fd4f58059630814cb31af6b3dea85e616b998`;
zero imports, Wasmtime 52.0.1 and Node WebAssembly both returned 1. Its
parser-free raw array and Unicode-text checks execute LENGTH alongside prior
arithmetic, CASE, membership, BETWEEN and LIKE examples. The 133-source
reference matrix was exercised in actual native tests, not the complete
matrix in WASM or a hosted browser. No performance timing performed.

## Collection subexpressions and containment

The pinned Wode evaluator accepts native list expressions, raw row arrays and
`@>`/`<@` containment. Add a typed `Operand.Collection` in the shared model and
`Expr.Containment` with explicit Contains/ContainedBy direction. No separate
MiniQuery evaluator, dynamic host calls, or generic value framework. The
private existing read representation retains ordered subexpression values;
public scalar evaluation continues to refuse final object/array results
(`NonScalar`), and predicate wrapping refuses them as `NonBoolean`.

List members are evaluated in order before their consumer; no implicit scalar
coercion. Thus a collection is not NULL or TRUE/FALSE, but NULL comparison or
arithmetic rules still apply before scalar coercion. The new frontend allows
native list subexpressions and charges every item to the lowering work budget
with the existing membership-sized 4096 item ceiling. LENGTH can count a
directly constructed Collection (all member expressions are evaluated before
counting); no new list-argument syntax is added to MiniQuery.

Containment follows the pinned actual implementation: evaluate the lexical
left operand before the right (even for `<@`); NULL propagates after both
operands are evaluated; check both array domains before validating elements;
validate every element in each array even if the required side is empty or
an earlier required item is absent. Only flat scalars are valid, and strict
membership includes NULL, duplicates do not alter set containment, and ±0
are equal. Nested object/array elements fail NonScalar; non-array operands
fail ContainmentOperand. The legacy predicate frontend does not gain this
new operation, and its canonical formatter explicitly refuses the new
Containment form. Native typed formatting still handles the original syntax.

The initial implementation uses linear lookup for small/one-required arrays,
separate numeric-bit and text sets plus bool/null flags for larger arrays
(the reference threshold is available count >=16 and multiple required
items). Normalize signed zero to one key; nonfinite numbers were already
rejected by the shared scalar conversion. This is a source-level algorithmic
choice, not a measured performance improvement.

Independent pinned Wode oracle appends 47 source cases to the verified 133,
for 180 regular sources × two value/predicate outcomes (360), plus the
unchanged three raw UTF16 compatibility boundaries. Includes standalone
collections (explicitly outside the scalar result domain), strict raw
predicates, bidirectional/duplicate/NULL containment, type-check priority,
validation after empty and miss, nested raw members and both small/indexed
paths. The previous 133 rows and three raw boundaries are unchanged.
JSON SHA-256 `12ed434a951a76b2bf85ab0d62fbbbf15aa41f36893222944054b56b3eb187c9`;
Blood SHA-256 `7bbf36bb0e4f22a5ece7d1a4a01a70364bfc066dec9e38c665c3785c7c0621b5`.
Regeneration --check is exact. The parser-free importing example now includes
both containment directions and indexed mixed-type membership. Actual validation on pinned Blood 0.0.30 (#b47e811c), source base 0edb866b:
check accepted, lint zero findings, Native MiniQuery 26/26 (all 360 reference
expectations, raw3 UTF16 boundary and explicit legacy interface refusal),
shared eval 16/16 (including direct Collection scalar-result refusal,
LENGTH nested collection count, invalid collection literal validation),
Document Query 5/5, parser-free importing example 1/1. No hosted browser
or measured performance claims are made.

Final freestanding `wasm32-unknown-unknown` release importer: 179,528 bytes,
SHA-256 `b5aeb4092842670a00c44c30f528fde41115bea96346f619216a9db70723873a`;
zero imports, Wasmtime 52.0.1 and Node WebAssembly both returned 1. Its direct
shared expression smoke executes both containment directions and indexed
mixed-type membership, including signed zero, alongside previous operations.
The complete 180-source matrix ran in Native tests; WASM evidence is the
representative parser-free importing example, not a complete corpus or browser.
