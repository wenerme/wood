# Typed Search package: verified Main-only grammar boundary

The public package `wood.lang.search` is caps[] and depends only on
Blood std. The PEG compiler is a build-time dependency of an example
probe, not a runtime dependency. The checked-in generated parser
is produced from the exact Wode full rule section and its
strict 54-site manifest in tools/peg-wode-search-grammar. Main is the
only allowed start rule. The identical trusted hooks change only
namespace. Additive generator private mode emits all generated
declarations privately and keeps existing default output unchanged.

The production facade projects the private closed capture into
the typed Search AST; UTF-16 code units preserve even lone surrogates,
and conversion to UTF-8 is explicit and strict. Finite numbers retain
binary64 bits including negative zero. Field / mention identifiers are
validated ASCII. Range forms preserve the explicit interval flags and
open endpoints. Dates preserve grammar syntax rather than interpreting
calendar dates. User-facing AST is not the evaluator's expression IR;
no implicit keyword/match/date/mention policy or generic Value.

Initial `parse_units` API runs Main directly with deterministic limits.
No Wode JS wrapper fidelity claimed. The actual Wode wrapper first
trims only U+0020/U+0009/U+000A/U+000D, fast-paths case-sensitive
absence of AND/OR/NOT substrings and any - " ( ) : @ or /*, then
splits only those four whitespace units. It catches JS RangeError
and degrades to keywords. Blood StepLimit/DepthLimit/InputLimit are
not equivalent to JS engine stack exhaustion; keep typed resource
errors by default. A compatibility fallback must be explicit, not
silently mask budget exhaustion. Do not claim per-node source spans
(the Wode AST has none and the current capture API does not retain
arbitrary node spans); optional original input/trim span is separate
metadata if a wrapper later requires it.

Formatter/optimizer are later independent requirements. Wode
formatter validates standalone/operand keyword and bare-string
readbacks, grouping and operator-word adjacency, finite number text
including -0, exact date syntax, comments and malformed contexts.
A naive renderer cannot claim round-trip compatibility. Establish
the actual formatSearch oracle and explicit failures before exposing
a formatter. A separate lowering adapter to wood.query.expr may
support carefully documented comparisons under supplied application
field and match policies; do not lower all Search syntax implicitly.

## Verification

Pinned Blood 0.0.30 verified: PEG generator 69/69 native tests;
typed Search package 6/6 native tests; external public API consumer
2/2 native tests including all 75 independently recorded Wode Main
goldens. Expected typed values are constructed from the pinned Wode
expectation files using their recorded hashes, not from Capture or
the production parser. Exact numeric bits, range form, open endpoint
presence, field/mention values and ordered syntax are structurally
compared. The optional reference generator re-checks tracked data:

    node tools/peg-wode-search-production/typed-goldens.cjs

An isolated standalone workspace containing only the public package
and examples/search-typed consumer (no PEG compiler) builds and runs
optimized native and freestanding wasm32-unknown-unknown. Wasmtime
returns 1 and the module has zero imports. A negative independent
consumer attempting to name wood.lang.search.Capture is refused by
the compiler (unbound_name). All generated value types and parser
entrypoints are private. No Wode wrapper/formatter/optimizer claim.

    tools/peg-wode-search-production/verify.sh /path/to/scratch
