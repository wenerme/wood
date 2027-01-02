# Exact Wode SQLite number_token lexical closure

**Current generator:** the unsigned start now shares the canonical dual-start
parser with [SignedNumber](../peg-wode-sqlite-signed-number/README.md). The
existing `generate.sh` entry point delegates to the new canonical generator;
the original unsigned oracle, fixture, API and default start are unchanged.
The source size/hash and compiler measurements below describe the historical
single-start verification receipt, not the new combined snapshot.

`wood.lang.sqlite.lex.number.parse` / `parse_units` returns `Token { kind,
raw }` with Decimal or Hexadecimal and the original spelling, including
underscores, case and exponents. No number conversion or binary precision
loss, sign parsing (`SignedNumber` is separate), number AST, SQL parser,
engine conformance or execution claim. A full-input syntax mismatch is
None; the original action's `invalid SQLite numeric literal` is a distinct
`Error.InvalidLiteral`. Resource failures remain distinct.

The five exact Wode lexical rules `ident_part`, `number_token`,
`hex_digits`, `digits`, `decimal_number` are extracted from revision
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, `tokens.peggy` blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1`. The action at closure bytes
[125,227) is preserved and bound to the native hook, never ignored; its
single captured `value` is not rewritten. The reference helper is the
fixed reviewed pure regex and numeric-bound function slice in `syntax.ts`
blob `52a96d1461c8cc85a239ceed449334cb68c3721b`. It is only inserted into
reference Peggy after checking the exact SHA and removing a TS annotation.
No arbitrary upstream action, initializer or import is executed.

The grammar already proves the decimal and hexadecimal regular shape.
The native hook preserves the helper's additional hex constraint: after
ignoring underscores and initial zero digits, at most 16 digits remain.
Deliberate hook failure maps to InvalidLiteral, including error precedence
before a trailing non-identifier character; an identifier-suffix mismatch
instead prevents the action. Unanticipated hook capture shape returns an
invariant sentinel, not an accepted token. No arbitrary host callbacks.

963 independent Peggy cases (228 accepted, 631 syntax mismatches, 104
semantic invalid literals), including 16/17-significant-digit limits,
leading zeros, separator placement, malformed exponents, Unicode identifier
boundaries, signs, NUL and trailing punctuation. SHA-256 closure
`40d3e17b8b26919caceb11d5e24a2b0a5d887e8869f62344da605a294b37e228`, helper
`1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41`, JSON
`7412ace94e54ecacfa403f84a3cded06c9bf91496995f83ea75c0ec0e0d76fc4`, Blood
`576911eb2fa2443def756bd801f320bf535177f8f708f4f8bc2cfb40c8a4729c`.

```sh
node tools/peg-wode-sqlite-number/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-number/generate.sh /path/to/woody
```

Actual existing Woody scoped-private generation admitted the unchanged
five-rule closure and exact action binding, two generations byte-identical
38,175 bytes SHA-256 `ab15dd626d00f7504e53d90d49df8da3698472a47d17d3ccfb737a24053fcca5`.
The generated parser child namespace isolates private symbols; no PEG or
host dependency at runtime. Typed facade/hook and importer verified below.


## Verified implementation receipt

Exact Wood main `e35ff69f83ac45063493b6a26e13d1c126fedc92` plus this
isolated overlay, pinned Blood 0.0.30: library and separate importer checked
and linted with zero findings. Native SQLite lexical tests 11/11, including
963 independent number outcomes and previous lexical regressions; importer
1/1. The current Woody generator regenerated the exact snapshot unchanged
(including the newer class-barrier changes). `blood pkg lock` verified five
external dependencies and left the original lock byte-identical.

Freestanding release `wasm32-unknown-unknown` build of export
`wood.examples.sqlite_number.wood_sqlite_number_smoke` produced 34,207 bytes,
SHA-256 `935b92a06540cb826622fd7f5901a90b9752322cd226c0748d70f7f8a61f5ada`.
Actual Wasmtime and Node independently returned 1; module has zero imports.
This is a portable typed lexical and error-semantics receipt, not full SQL
or browser compatibility.
