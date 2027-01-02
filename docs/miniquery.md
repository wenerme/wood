# MiniQuery

MiniQuery provides a Wode-compatible generated typed syntax frontend
and shared value evaluation. Its parser, formatter and lowering live
in `wood.lang.miniquery`; evaluation lives in `wood.query.eval`.
The legacy handwritten predicate contract remains a separate
compatibility API. There is no implicit fallback between frontends.

## Woody commands

Build with `just build-woody`; use `./target/woody` if the executable
is not on PATH. See [Woody](woody.md) for the full command reference.

| Command | Frontend and result |
|---|---|
| `lang miniquery parse QUERY` or `parse --stdin` | Always generated; typed AST JSON |
| `lang miniquery fmt QUERY` or `fmt --stdin` | Legacy by default; `--frontend generated` selects native formatting |
| `lang miniquery eval --query QUERY --input FILE` | Legacy predicate by default; `--frontend generated` selects shared value evaluation |
| `lang miniquery eval --frontend generated --mode scalar ...` | Generated only; typed scalar result |

Parse and format each accept exactly one positional query or `--stdin`,
strict UTF-8 bounded to 1 MiB of input bytes (the legacy parser's
smaller 64 KiB limit still applies when selected). Stdin allows literal
NUL and line breaks that cannot reliably be passed through command-line
arguments. Use `--` before a dash-prefixed positional query. Eval gets its
expression from `--query`, and a record JSON file or `--input -`
from stdin (bounded to 1 MiB). Use `--mode predicate` (default) or
`--mode scalar` (generated only).

```sh
woody lang miniquery parse "CASE WHEN a > 0 THEN a*2 ELSE 0 END"
printf '%s' '2+3*4' | woody lang miniquery parse --stdin
woody lang miniquery fmt --frontend generated "1+2*3"
printf '%s' '2+3*4' | woody lang miniquery fmt --frontend generated --stdin
echo '{"a":4}' | woody lang miniquery eval --frontend generated --mode scalar --query "CASE WHEN a > 0 THEN a*2 ELSE 0 END" --input -
echo '{}' | woody lang miniquery eval --frontend generated --query 'a+1>0' --input -
```

The first formatter prints `(1 + (2 * 3))`; scalar evaluation prints
`{"kind":"number","bits":"4620693217682128896","value":8}`;
the final predicate prints `{"matches":false,"truth":"unknown"}`.

### Output and errors

Parse emits `wood.miniquery.ast/1` JSON: semantic syntax, not original
source spelling or a Wode JSON wire alias. Text is strict UTF-8
or an explicit UTF-16 unit array. Generated format returns strict UTF-8
plus one final LF, preserving literal NUL and line breaks inside strings
rather than inventing escape syntax. Number nodes retain decimal-string
IEEE-754 binary64 bits and a JSON numeric value (null for overflow
with exact bits retained). CASE without ELSE differs from CASE with
literal NULL else.

Scalar output has `kind` and `value` (`null`, `bool`, `number`,
`text`), plus exact decimal-string `bits` for number. An object or
array is not a scalar result. Predicate output is
`{"matches":true|false,"truth":"true"|"false"|"unknown"}`.
Only true matches; false and unknown are ordinary successful results.
Generated predicate evaluation refuses nonboolean, nonnull results
rather than coercing them.

Invalid options, parse, lower, compile, input, evaluation, format
and encoding failures return exit 2, emit a corresponding
`wood.query.diagnostic/1` stderr JSON diagnostic, and emit no partial
stdout. They do not trigger a different frontend.

## Public library APIs

Compile a value once and evaluate repeatedly:

```blood
let syntax = wood.lang.miniquery.parse_ast("CASE WHEN a > 0 THEN a*2 ELSE 0 END")?
let operand = wood.lang.miniquery.lower_expression(syntax)?
let program = wood.query.eval.compile_value(operand)?
let row = std.json.Value.parse(r#"{"a":4}"#)?
let result = program.evaluate(row)? // Number(8.0)
```

Use `program.truth(row)` for strict three-valued predicates.
[Document Query](query.md) lowers structured JSON directly to shared
query expressions without rendering and reparsing text.

- `parse_ast(source)` returns `wood.lang.miniquery.ast.Expr`;
  `parse_ast_units(units, AstLimits)` accepts UTF-16 code units directly,
  including captured text that cannot be represented in strict UTF-8.
- `format_ast_units(syntax)` returns UTF-16 text; `format_ast(syntax)`
  returns strict UTF-8 when representable. Canonical formatting verifies
  typed AST readback and refuses nonfinite numbers, unsupported string
  shapes, changed semantics, unrepresentable text and resource limits.
- `lower_expression(syntax)` returns `wood.query.expr.Operand` for
  `compile_value`. `lower_predicate(syntax)` returns the established
  smaller `wood.query.expr.Expr` contract for `wood.query.eval.compile`.

Legacy `parse(source)` returns the smaller shared predicate expression;
`format(expr)` is its corresponding canonical formatter. These retain
their existing behavior. `format_expression(operand)` and
`format_predicate_expression(expr)` format shared value/predicate models
where supported, without requiring a native syntax AST.

## Supported syntax and evaluation boundaries

The generated frontend uses the 45-rule pinned Wode Main closure with
reviewed Blood semantic hooks. It does not depend on `wood.peg`,
Node.js or runtime JavaScript execution. Parser semantics preserve
`==` normalized to `=`, `!` to NOT, distinct `<>` and `!=`,
signed zero, raw UTF-16 units and finite/nonfinite number bits.

Parsing is separate from admission for value evaluation. Generated
evaluation supports arithmetic, basic comparisons, IS, AND/OR/NOT,
simple/searched CASE, literal and dynamic IN, BETWEEN, LIKE, field
references, collections as subexpressions, containment `@>` / `<@`
and LENGTH. LENGTH is the only builtin. Custom functions and regex
evaluation are explicit refusals, not arbitrary host callbacks.
The shared evaluator uses typed operators, binary64 numeric semantics,
missing/null policy, lazy CASE and short-circuit predicates. It
preserves reached error ordering. It does not execute SQL, infer
provider semantics or accept every syntax tree as a scalar/predicate.

Legacy parse/format and `lower_predicate` admit boolean/NULL, field
paths, standard comparisons, IS NULL/TRUE/FALSE, literal membership,
LIKE and BETWEEN. Arithmetic, CASE, dynamic list items, containment,
regex and functions are outside this contract. Legacy formatting
refuses computed expression shapes that cannot round-trip.

### Resource policies

| Boundary | Limit |
|---|---|
| Legacy parser | 64 KiB input; nesting/path length 64; membership 4096 |
| Generated `AstLimits.defaults()` | 1,048,576 UTF-16 units; 1,000,000 recognition steps; 256 generated frames |
| Generated CLI AST encoder | 8192 nodes, 1,048,576 text units, 4 MiB encoded output |
| Typed projection, formatting/readback and lowering | Independent bounded stages |

Generated recognition frames are not handwritten parenthesis depth.
With default limits, eight nested parentheses or 64 repeated NOT can
exceed generated recognition limits where legacy predicate evaluation
accepts them; legacy formatting itself refuses the 64-NOT tree. Typed
projection admits 256/257 flat arithmetic operands and refuses 258
despite successful private capture. Generated diagnostics do not
invent legacy UTF-8 byte offsets. These are measured boundary cases,
not a claim of unlimited Wode compatibility.

## Reproduce the reference checks

Pinned Wode [52f5cf44](https://github.com/wenerme/wode/tree/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d),
grammar blob `6a08d3732a3ead3908cd5f7d8099400bce44aea2`,
generated parser blob `091805a9dbab608335c9ed7321c73871e5195cd3`,
Peggy 5.1.1. Normal Blood consumers do not need reference runtimes.

```sh
just build-woody
just miniquery-cli-reference /path/to/pinned-wode
just miniquery-shared-value-reference /path/to/pinned-wode
just miniquery-resource-boundary-reference /path/to/pinned-wode
blood test pkg/lang/miniquery pkg/query/eval apps/woody
```

The integrated actual CLI gate checks 283 Main inputs: 240 exact AST
successes, 41 expected syntax refuses, and two isolated UTF-16 inputs
not representable by CLI stdin. Of 240 admitted UTF-8 inputs, 239
formatter outputs exactly match Wode and one is explicitly refused.
All 180 generated scalar and 180 predicate expectations pass.
This is a bounded compatibility corpus, not unrestricted Wode or SQL
semantics. Native and freestanding WASM consumer fixtures are part
of repository verification. See the
[actual CLI receipt](../.agents/logs/capability-completion-20270102/c1-combined.md)
and [reference tooling](../tools/woody-lang-miniquery/README.md).

Search is a separate dialect, with its own typed AST, wrapper,
formatting and normalization/optimization APIs. See
[Woody Search](woody.md#miniquery-and-search); it does not use
MiniQuery's evaluator or infer provider matching.
