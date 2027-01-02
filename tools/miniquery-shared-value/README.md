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
