# Shared typed query projection to native MiniQuery syntax

Implemented and verified on main base `8af9bbd` (initial source base `2ce7799f`). Public `expression_ast` and
`predicate_ast` project representable shared `wood.query.expr.Operand` / `Expr`
values to the existing native typed MiniQuery AST. `format_expression` and
`format_predicate_expression` reuse `format_ast` and its exact native readback
policy, including UTF-16 semantics, numeric bits and explicit resource refusals.
No new parser, grammar generation or formatter is implemented. The shared
query engine stays independent of the language/parser packages. Legacy
`format(expr)`, `parse`, and `lower_predicate` remain untouched.

```blood
let field:wood.query.expr.Operand=.Field{path:wood.query.expr.Path.new(["title"])}
let value:wood.query.expr.Operand=.Arithmetic{
    op:.Add,
    left:Box.new(.Length{operand:Box.new(field)}),
    right:Box.new(.Literal{value:.Number{value:1.0}}),
}
let text=wood.lang.miniquery.format_expression(value)?
// (LENGTH(title) + 1)
```

The scalar and predicate entry points deliberately differ. A projected
predicate must be consumed in predicate context: raw `TruthValue` operands
are checked by the consuming logical operation / predicate wrapper. In a
shared *value* position, a predicate-valued `TruthValue` over an arbitrary
field/number/text cannot be rendered as plain value without changing an
error into a result. Refuse it explicitly unless bool/NULL is guaranteed.
This is a typed shape projection, not a claim of byte-for-byte original query
or exact shared representation roundtrip. Shared Ne normalizes to `!=` and
the sole supported built-in spelling to `LENGTH`. A dynamic list of entirely
literal terms may lower back to the static membership variant; no semantic
change is claimed by that normalization.

Other refusals: invalid native identifiers/paths, nonfinite literals, empty
CASE, degenerate logical groups, computed list items/LENGTH arguments/BETWEEN
bounds (the pinned grammar admits only literal/field `Value` there), native
string delimiter/UTF-8 restrictions, native left-nested same-op logic that
cannot roundtrip exactly, bounded projection/format/readback limits. Legacy
formatter still handles its original degenerate-group behavior. Explicit
refusals are not fallback text rendering. The shared expression projection
uses a depth64/work65,536 logical budget; native formatter/readback retains
its independent existing policy. No arbitrary callback, regex, or SQL dialect
semantics are added.

## Independent Wode oracle

`oracle.mjs` verifies actual pinned Wode revision `52f5cf44` and exact parser,
formatter and queryText blobs. It starts from the independently generated
180-source shared-value corpus (JSON SHA-256
`12ed434a951a76b2bf85ab0d62fbbbf15aa41f36893222944054b56b3eb187c9`),
excludes eight sources that explicitly fail before shared value execution
(nonfinite literal, unsupported function, bad arity), and normalizes only
shared Ne and LENGTH spelling. It then runs the actual Wode formatter and
asserts its own exact typed parse/format equality. Three explicit additional
normalization cases bring the independent reference to 175 accepted source
expressions. No fixture uses arbitrary host semantics.

```
node tools/miniquery-shared-format/oracle.mjs /path/to/pinned/wode --check
```

JSON SHA-256 `fe4b47f5e5d50e80d55dfd3efa7d5e26821c4e19f4bc677ec91e156b2ea97fe3`;
Blood fixture SHA-256 `de4514b2e13fce4e64ddc9be82df389a997257756364faecb056c2bfdae894be`.
The source tests compare the actual native formatter candidate spelling to
Wode and require `format_expression` to return that spelling or an explicitly
reproduced native recognition resource limit (not a hidden shape mismatch).
Direct construction tests assert refusal of unrepresentable value/coercion
shapes and legacy formatter behavior. The importing typed MiniQuery example
now builds a shared computed value, formats it, reads it back, and evaluates
it via existing shared ValueProgram. Actual check accepted and lint zero findings on pinned Blood 0.0.30
(#b47e811c), Native MiniQuery 33/33. All 175 reference spellings were accepted
with exact native typed readback; the fixture asserts zero resource refusals.
A separate ten-step left-associated arithmetic case confirms that the native
readback still reaches an actual resource limit and the shared formatter
explicitly returns Native.VerificationLimit, with no fallback. The public
unsupported shape controls also passed. Independent importing typed MiniQuery
example Native 1/1. No browser or timing claim.

Final freestanding release `wasm32-unknown-unknown` typed MiniQuery importer:
416,924 bytes, SHA-256 `422388aa0c5d05851383915cd29d5cf7e9fb7ce273d2a0f7129ccc1acef20dd0`,
zero imports; Wasmtime 52.0.1 and Node WebAssembly both returned 1. The
consumer executes the direct shared arithmetic/LENGTH formatting,
parsing, lowering and scalar evaluation roundtrip, alongside the previous
typed probe. All 175 independent source formatting cases ran in Native,
not full corpus WASM or hosted browser.
