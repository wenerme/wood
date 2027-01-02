# Exact Wode SQLite SignedNumber and number_token

`wood.lang.sqlite.lex.number.parse_signed` / `parse_signed_units` returns
`SignedToken { sign, number }` and `raw()` gives the original grammar's
normalized string (sign + magnitude without trivia). Existing `parse` /
`parse_units` remains strictly `number_token`, unsigned, default generated
start, and keeps its prior public behavior and original independent oracle.
No float or integer conversion. The same error types and bounded native
recognition apply; no SQL parser, SQL execution or engine conformance claim.

The ten original reachable rules in Wode SQLite `tokens.peggy` are extracted
from revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, source blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1`: the two starts share the exact
numeric and trivia rules. The two reviewed actions keep their original
bodies/spans/labels; `number_token` uses its existing hex-bound hook once,
`SignedNumber` binds ` return (sign ?? '') + n; ` to typed sign and magnitude.
The exact pinned pure numeric helper slice from `syntax.ts` is used only in
the separate Peggy reference, as in the already verified unsigned slice.
No other Wode host actions, arbitrary code or initializers are executed.
Trivia is discarded exactly as upstream, including optional sign, whitespace
or comments even without sign, and no trailing trivia after the magnitude.
An overlong hex capture still yields InvalidLiteral before trailing
non-identifier punctuation but an identifier suffix prevents the action.

2,231 independent signed outcomes:326 accepted,1,837 syntax mismatches,68
semantic invalid literals. Cross-products of sign, trivia, comment forms,
number spelling and identifier/trailing boundaries; malformed mixtures.
Original 963-case unsigned oracle and fixtures remain byte-identical.
SHA-256 dual-start closure
`48cb6d0057ef9fe854d4b52f257c9e0ddca0088044611de7208f5f7e400c4a25`, helper
`1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41`, JSON
`7021b7acf2e5243bff80f9154b095868715dcf40bd996890eb2f9b456695e84d`, Blood
`7334143bc7401ef7bc7c8af22cc85a1dc9ee00d3400d83f57a39fbe3ecf36992`.

```sh
node tools/peg-wode-sqlite-signed-number/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
node tools/peg-wode-sqlite-number/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-signed-number/generate.sh /path/to/woody
```

Actual existing Woody admitted both starts without changing a rule or adding
generator support. Two generations byte-identical63,464 bytes SHA-256
`7d5ae8bbd93c746a49ed076e396752c8a047fe238fde0c4135c1b339fdea14b7`.
This replaces the prior isolated generated number snapshot (no duplicated
numeric parser or semantic hook); existing unsigned `generate.sh` delegates
to this canonical generation entry point. Old unsigned oracle provenance is
retained unchanged. The generated parser remains private, with no runtime
PEG dependency or host capability. Both old and new interfaces verified below.


## Verified implementation receipt

Exact Wood main `86edb217be96b38d915a8f2fad47d0c5ae0cea59` plus this
isolated overlay, pinned Blood 0.0.30: library and new independent importer
check/lint zero findings. Native lexical suite 13/13, including original
963 unsigned outcomes and new 2,231 signed outcomes; both separate unsigned
and signed consumers 1/1. Both independent oracle `--check` runs and
canonical dual-start regeneration byte-identical. `blood pkg lock` verified
five dependencies, lock byte-identical.

Freestanding release `wasm32-unknown-unknown` actual Wasmtime and Node:

- `wood.examples.sqlite_signed_number.wood_sqlite_signed_number_smoke`:
  47,140 bytes, SHA-256
  `dd7371d54d58219aacaef835a1630f3dde3594b23de8ab674e92fdc9b97d9689`;
  return1, zero imports.
- Existing `wood.examples.sqlite_number.wood_sqlite_number_smoke` recompiled
  against the canonical dual-start program: 34,456 bytes, SHA-256
  `50798ec792dcf35cb6ddf332123ecb5c204ee37975b40bf79dbffc6f9b75e712`;
  return1, zero imports (previous single-start baseline 34,207 bytes).

This verifies both typed lexical paths after consolidation, not full SQL or
browser compatibility.
