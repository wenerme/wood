# Exact SQLite TypeName and context-sensitive TypeWord

**Current generator:** this typed facade opts into [static private
start entries](static-starts.md), retaining exact original six-start dynamic
source as the prefix and all previous behavior. The following original
size/verification receipt describes the dynamic baseline; the static
receipt records the subsequent measured NamePath and TypeName savings.

`wood.lang.sqlite.lex.identifier.parse_type_name` / `_units` returns a
parser-produced typed `TypeName`: names in original quote modes, optional
one/two raw signed size strings, optional source UTF-16 only when the
original differs from canonical formatting. Accessors expose names/size
without allowing edits that invalidate source provenance. `canonical_utf16`,
`format_utf16` and strict `format_utf8` distinguish normalized vs original
source (malformed UTF-16 is not replaced). TypeWord has its own full-input
entry; its generated predicate also participates in TypeName, including
multiword `GENERATED ALWAYS AS` exclusion. No schema lookup, affinity
inference, arbitrary AST mutation, SQL parser or SQL execution claim.

This extends the prior Identifier/path canonical generated program to six
starts, retaining default Identifier and all four old starts. Exactly 20
original Wode rules from SQLite tokens blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1` at revision
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, 14 audited action/predicate
sites with exact body/span/ordered labels. No syntax rewrites. The TypeName
whole-input facade performs the original formatting comparison after
successful recognition; this action cannot alter matching. It preserves
source only when the exact canonical differs. Other action hooks preserve
numeric error, quote and order semantics. The existing standalone number
hook and this type-size hook share a pure `hex_significant_digits` lexical
helper; no duplicate semantic-width parser. Full lexical syntax remains in
exact source, and numeric values remain raw strings.

The independent Peggy oracle uses only pinned reviewed source slices: the
existing pure identifier and number helpers from `syntax.ts` blob
`52a96d1461c8cc85a239ceed449334cb68c3721b`, formatting helpers from `names.ts`
blob `48be9abce429e7e9b9915919d9d17c99d1da57f4`, and exact `omit` from query
blob `9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc`. Only TypeScript annotations
are removed to run those pure helper functions in the offline reference.
No unrelated imports, initializers, submitted scripts or SQL are executed.
Canonical expected values generated from exact pinned format function, not
from Wood. Formatter source-validation path for user-mutated AST is not
claimed; TypeName is an immutable parser-produced view.

779 inputs × two starts = 1,558 actual independent Peggy outcomes, TypeName
449 accepted (278 retained original source),288 mismatch,42 semantic numeric
invalid; TypeWord105 accepted. Canonical/source comparisons, signed sizes,
quote escapes, comments, multiword boundaries, generated-always-as exclusion,
UTF-16 raw names and malformed syntax. Old Identifier/path/unsigned/signed
fixtures and oracles unchanged. SHA-256 closure
`5ff76f74931619284313947e3831fa08e7ce5aa0f14cf612e100b4843c51d4ab`, formatter
`e6bd0d06790f39239cfda303858100c0a63264cb5583d9d5dcf77c4c2e9fac4b`, omit
`69df550492f4b9f40c907f65602e5c3835b6edcb7dc024eeae3cb96c5a50dc64`, JSON
`15bd9029f5b3a6c9a9049b782553f5fedd2fd48f721523835ed99c2db2fa1995`, Blood
`d2d33e158dd6803a73206d18f9b52d4578fb0255fb461ab92bdbeaaebb7d1563`.

```sh
node tools/peg-wode-sqlite-type-name/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-type-name/generate.sh /path/to/woody
```

Actual D1 Woody generator admitted unchanged six-start closure and exact
bindings, two outputs byte-identical192,464 bytes SHA-256
`4f0a3a439ae57efa073d3dcaf705d1f44ddebb61aae81e3c2e67a349c5762c68`.
Existing path regeneration delegates to this canonical generator. Native facade/hook, number helper refactor and independent importer verified below. No runtime PEG/host dependency.


## Verified implementation receipt

Exact Wood `5b8b56b6d44c047a0ae7d12dfa7442ef46dd6efa`, tree
`ee2db1bb90aae07eef05f9eb90820087a8204a6c` plus this isolated overlay,
pinned Blood 0.0.30: library and new independent importer checked and
linted with zero findings; Native lexical suite 20/20 includes 1,558 new
outcomes and all prior unsigned/signed number and identifier/path fixtures.
Five separate old/new importing examples each 1/1. All five independent
oracles check byte-identical; D1 and D2 regeneration identical. No actual
compiler fixes. `blood pkg lock` five dependencies verified, byte-identical.

Freestanding release `wasm32-unknown-unknown` actual Wasmtime and Node:
each independently returned 1 with zero imports.

| Export prefix `wood.examples.` and smoke export | Bytes | SHA-256 |
|---|---:|---|
| `sqlite_type_name.wood_sqlite_type_name_smoke` | 102429 | `042c4c428b2ea937f9ea32cb3b8dc8a0e4e1f0c112c89643a0732b9901f427b1` |
| `sqlite_identifier.wood_sqlite_identifier_smoke` | 43808 | `b32606a54e3e3f27f6e2ff22607f5d6f520b7839a4e1d5dfbc5a81fc51c82ecd` |
| `sqlite_name_path.wood_sqlite_name_path_smoke` | 96496 | `cc24f9b40feabc85982b588d6b16057a5c4707a9b24faaca2d48c0165137ced9` |
| `sqlite_number.wood_sqlite_number_smoke` | 34717 | `7b495598c10314007c8136db339189860e8a458ce4bc6c68c5353b9b53e1d15e` |
| `sqlite_signed_number.wood_sqlite_signed_number_smoke` | 47401 | `0d0f0a252cdc785325bfc0d0251289719122f66777064facd1e8cc3a0dbb8cf6` |

Previous four-start path module was 70,613 bytes; the new 96,496-byte
measurement is a real size tradeoff (+25,883 bytes / ~36.7%) with no
behavior change. Identifier-only default path remains essentially unchanged
(43,809 to 43,808). This suggests a future independently generated static
start entry design may improve selective linking; no universal DCE or
performance claim is made. Number-only modules each increased 261 bytes
with the new shared validating width helper. No full SQL, affinity,
execution, or browser compatibility claim.
