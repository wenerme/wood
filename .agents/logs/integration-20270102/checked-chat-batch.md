# Integration verification — 2027-01-02

Base eb91d7028c596bcf8196dcb2a5c978b665863b3c. Exact tested source
candidate eb6f98e3cb3bd2e119cd1679ad625b0cd3d73cca (tree
74571e9410dc5595d498e5f2c4c4f21a9a4dc7d1). The CI-only timing layer
09b44c2751be1576c6f3bc8ab097f716143c8043 (tree
d9aa07ef368cc9aaadaeb6ab0b93a974eeb740d5) and this receipt follow
without changing compiled sources or the existing validation gates.
The timing wrapper's positive and negative self-test and shell syntax
check passed; hosted phase durations require subsequent CI.

- Blood 0.0.30 frozen five dependencies. Full check, lint zero
  findings; uncached Native 1653/1653 with zero failed/skipped/refused.
- Node 26.15.1 and Bun 1.5.0 each 36/36 full pinned reference tests;
  TypeScript passed. Canonical inventories and nine self-tests passed;
  WASM registry 165 builds/166 assertions, legacy 144/145 exact trace.
- Actual rebuilt Woody and woctl Native. Independent SQLite foreign-key
  REFERENCES reference 920 cases (588 matches to full Wode including
  exact AST/format, 25 broader matches outside scoped interface,
  307 full rejects); deterministic Woody regeneration matches.
- Actual native localhost typed retry-delay and explicit checked
  service call both pass. Checked call discovers once then invokes at
  most once; invalid/unsupported input schema prevents invocation,
  exact large numbers retained, output validated; generic default call
  unchanged. No real provider or tool invocation.
- Actual freestanding Wasmtime selected checks:
  sqlite-references SHA256 b0361974ad0563e836b22d79e1ebc7b4973d7ef41f82c45ee8bde765c8a3595a;
  chat-assistant-replay SHA256 d09b73b31ba3789e2878f8b1215519e518f741cadace0e6b328d47fc9698dee9;
  chat-search-options SHA256 d93866a45bd0f7139711ad87f20df2344a7ba34a48035c47093aa27ef55f2468.
  Each returned 1. Chat replay diagnostics explicitly retain unsupported
  output distinctions; inert supplied search metadata typed without any
  search/location discovery or network action.
- Rebuilt freestanding woctl browser guest SHA256
  e2d9662e129e301bde3b548dacbab63776a9493746624ef7a08a029e3e30c726.
  Node host suite 39/39, actual guest ABI, mocked Fetch, profile/stream
  behavior, typed delay and checked call. Real browser integration is
  separately executed by hosted Linux CI, not claimed by this local suite.
- Google Files read-only metadata and text stream collection: independent
  pinned SDK/Vercel reference, exact fields and usage snapshots; explicit
  missing semantic finish despite transport EOF. No actual file
  access, download, deletion, model inference or tool execution.
- Batch JSON Schema authoring: same exact outputs and checksums, native
  Release benchmark with 56 timed samples in four actual consumer
  workloads. Median edit+encode+checksum speedup 1.46–3.52x and lower
  Blood-accounted cumulative allocation counts. Detailed raw samples,
  precise measurements, code and reproduction in
  tools/jsonschema-batch-bench; no whole-service speed claim.

Previous main eb91d70 hosted run 53298219871: both platforms and publish
job succeeded. Publish logs verified both artifact digests and emitted
the actual release URL:
https://github.com/wenerme/wood/releases/tag/develop-eb91d7028c596bcf8196dcb2a5c978b665863b3c
Independent local public REST lookup returned 403, so independently
downloaded release bytes are not claimed for this revision. This is
distinct from verified workflow artifact generation and publish.
