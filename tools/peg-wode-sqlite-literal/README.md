# Exact Wode SQLite blob and current date/time lexical boundary

The typed facade `wood.lang.sqlite.lex.literal` covers two exact starts in
Wode SQLite `tokens.peggy`: `BlobLiteral` and `CURRENT_DATE_TIME`.
`parse_blob`/`parse_blob_units` returns original case-preserving hex payload
and optional source range; type='Literal', kind='blob' are inherent in the
result type. `parse_keyword`/`parse_keyword_units` returns typed Date, Time,
or Timestamp plus exact original spelling. Neither computes current time,
interprets SQL expressions, executes SQL, scans partial input, or claims full
SQL grammar compatibility. Syntax mismatch is None; resource errors explicit.

Exact revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, SQLite tokens
blob `6bc3ed3290bbe45a143b567d7ec05102627aa5e1`: the original three-rule
closure `CURRENT_DATE_TIME`, `ident_part`, `BlobLiteral` is extracted by
source spans. The sole `BlobLiteral` action is audited and bound natively:
` return at({ type: 'Literal', kind: 'blob', value }); `. No host action is
stripped. The reference executes only this exact action and fixed reviewed
`withLocations`/`at` helper from pinned `query.peggy` blob
`9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc`, with source and exact helper
body checked. No other initializer, command, import or host code is run.
The native typed range is returned iff the flag is true, only for a
successful whole-input parse: UTF-16 start0/end input length, independently
checked against actual Peggy `range()` output. A partial-input range or
broader AST location model is outside this API.

707 distinct inputs × three reference modes (blob with/without locations,
keyword) = 2,121 independent Peggy outcomes, accepted31 blob cases each mode
and11 date/time keyword cases. Empty/odd/even blob payloads, case, every
ASCII unit, delimiters, raw UTF-16 boundary/NUL, deterministic malformed
inputs, identifier suffix and mixed-case keywords. SHA-256 closure
`ae3c58d17c82cc355570bcadbd5b07efa33ef9b2638b1a8ddf01b89aa79b8cfd`, helper
`ebc7f7a4f5fa19cf15bb02dd3f42abe2cd3927c02ae535e6d8ce60544403dd78`, JSON
`348dc4bb1c7597166cd50404d0e9ba2a63bca5c22e5c1df9a236d15aea01151f`, Blood
`7fcad694c79f08a947017c76dc2f46feb527e7cbddbbc67ca53bf4e39465673a`.

```sh
node tools/peg-wode-sqlite-literal/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-literal/generate.sh /path/to/woody
```

Actual existing scoped-private Woody generation admitted exact closure and
binding, two generations byte-identical23,211 bytes SHA-256
`b8af22b6b7d3b7908134841e3805082411a9599084fcd79b6a0eeb19f89a8b10`.
Private generated child namespace, no runtime PEG dependency or host
capabilities. Typed facade/hook and independent consumer verified below.


## Verified implementation receipt

Exact Wood candidate `0d7872454538898f680a9b9d91345a2e7b77e567` plus this
isolated overlay, pinned Blood 0.0.30: library and independent importer
both checked and linted with zero findings. Native SQLite lexical tests
13/13 including all 2,121 independent blob/keyword outcomes and prior
regressions; importer 1/1. Current Woody regeneration unchanged;
`blood pkg lock` verified five external dependencies and left the original
lock byte-identical.

Freestanding release `wasm32-unknown-unknown` build of export
`wood.examples.sqlite_literal.wood_sqlite_literal_smoke` produced 40,852
bytes SHA-256 `16bb6c27195e8e862111c90402531ce93abe745300d7117adce2e04a1a95c4d8`.
Actual Wasmtime and Node both returned 1; module has zero imports.
No clock, SQL execution, full parser, or browser support is asserted.
