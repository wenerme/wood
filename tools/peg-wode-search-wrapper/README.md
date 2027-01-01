# Wode parseSearch wrapper: exact bounded preprocessing

The pinned upstream wrapper is wenerme/wode commit
52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
packages/wener-miniquery/src/search/parseSearch.ts, blob
def44e6f6fbb51f36e12735a95a7d0fed9e08a71. It is copied verbatim.
prepare-reference.mjs verifies SHA-256 and Git blob, strips TypeScript
annotations with Node 24.24.0, removes the single parser import, and
injects the original parser dependency through a static module. Trailing
horizontal whitespace left by the type-stripper is deterministically removed
from the transformed module only; upstream raw bytes remain untouched.
No arbitrary source evaluation. The reference module and exact
full Peggy grammar/initializer hashes are checked before running the
reviewed wrapper and trusted Peggy 5.1.1 reference.

    node tools/peg-wode-search-wrapper/prepare-reference.mjs
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-wrapper/oracle.mjs
    tools/peg-wode-search-production/verify.sh /path/to/scratch

The new public APIs are distinct:
- parse_units(units, limits): unchanged direct Main grammar.
- parse_search_units(units, limits): explicit Wode preprocessing for
  arbitrary UTF-16 including raw lone surrogates.
- parse_text(text, limits): strict valid UTF-8 str convenience for the
  wrapper, converted to UTF-16 with bounded original length.

Wode trim and fast splitting recognize only ASCII space/tab/LF/CR;
Unicode whitespace such as NBSP, VT, FF, BOM and U+2028 is not
trimmed by this wrapper. The grammar comment action independently
uses the original ECMAScript String.trim whitespace semantics.
The fast path uses the original case-sensitive substring detector
AND/OR/NOT or any - " ( ) : @ or /*, including embedded operator
strings. No normalization of Unicode, case or number semantics.

Resource behavior deliberately differs from Wode's unbounded wrapper:
original UTF-16 input length is capped before trimming, even for blank
input. A wrapper invocation costs one unit of work, scanning costs one
per original unit, and splitting/copying costs one per trimmed unit.
The grammar receives the remaining step budget. Depth limits apply to
grammar traversal; the plain-word path is iterative. No StepLimit,
DepthLimit or InputLimit is silently converted to a keyword result.
Wode catches JavaScript RangeError for extreme engine stack exhaustion;
that threshold is not Blood's deterministic budget and no fallback is
claimed. Null/undefined reference inputs yield an empty list; the
typed API takes explicit text or UTF-16 units (empty input is supported).

309 distinct wrapper inputs: 169 observed grammar invocations, 133
plain-word fast paths, 7 empty, 299 valid UTF-8, 10 raw malformed
surrogate sequences. Every case compares exact typed AST and all
valid inputs additionally use parse_text; separate route/trim matrix
compares the actual upstream branch and exact ASCII trim bounds.
All 75 original Wode test goldens included. Coverage includes
Unicode whitespace/case, supplementary and lone surrogates, control
units, embedded operator substrings, signed numeric negative zero,
overflow text fallback, mention, open range, date, comments.
Old 75 public typed golden generated fixture remains byte-identical.

No new PEG generation or hook change. No generic formatter, optimizer,
or evaluator lowering. The standalone consumer has no runtime PEG
compiler dependency.
