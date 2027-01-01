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

`parse_units` runs Main directly with deterministic limits. Explicit
`parse_search_units` implements Wode parseSearch preprocessing over
UTF-16; `parse_text` is the strict UTF-8 convenience for that API.
They trim only U+0020/U+0009/U+000A/U+000D, fast-path case-sensitive
absence of AND/OR/NOT substrings and any - " ( ) : @ or /*, then
split only those four whitespace units. The actual JS wrapper catches
RangeError and degrades to keywords; Blood StepLimit/DepthLimit/
InputLimit are not equivalent to JS engine stack exhaustion. We
validate original input length and charge bounded wrapper work before
passing remaining steps to Main, keep typed resource errors, and do
not emulate JS fallback. Do not claim per-node source spans (the
Wode AST has none and the current capture API does not retain them).
See tools/peg-wode-search-wrapper for the pinned wrapper differential.

The strict typed formatter now admits a verified Wode spelling subset
via format(Query, FormatLimits) and quote_search_string(Text, FormatLimits).
The output is UTF-16 Text, exact typed readback is required, and syntax
changes (including inserted groups or exact-keyword flags) fail closed.
Finite binary64 number spelling uses the pinned Blood shortest-decimal
digits and ECMAScript notation with Wode signed-zero behavior. The
independent 4566-bit-vector probe checks exact spelling. See tools/peg-wode-search-format for the exact
upstream reference and bounded formatter contract. The bounded comparison
normalizer complements direct comparison NOT and preserves all other syntax,
without rendering/reparsing. Whole optimizer and semantic-equivalence mode
remain separate. See tools/peg-wode-search-normalize.
A separate lowering adapter to wood.query.expr may
support carefully documented comparisons under supplied application
field and match policies; do not lower all Search syntax implicitly.

## Verification

Pinned Blood 0.0.30 verified: PEG generator 69/69 native tests;
typed Search package 16/16 native tests; external public API consumer
4/4 native tests including all 75 independently recorded Wode Main
goldens, 309 wrapper cases, and 168 formatter plus 10 quote cases. Expected typed values are constructed from the pinned Wode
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
entrypoints are private. No JS RangeError fallback, full numeric formatter, semantic-equivalence formatter or optimizer claim.

    tools/peg-wode-search-production/verify.sh /path/to/scratch
