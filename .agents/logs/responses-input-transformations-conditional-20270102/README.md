# Native reported Responses input transformation metadata

Pinned official SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/response.py
blob e8855f143d4fc356b5e09e25486174bb35511041.
Pinned InputTransformation records required opaque identifier, action
literal removed, type literal reasoning, and one of five reason labels.
Native typed ReasoningInputTransformation owns this document. Open action
and reason enums preserve unexpected future wire values; open outer
InputTransformation keeps unknown future tagged objects without requiring
known reasoning fields. Ordered native Response list preserves missing,
null, empty, unknown nested fields and duplicate unknown extensions.
Malformed known record fields reject structural decoding. No input changes,
reasoning content extraction/reconstruction, policy decisions, retries,
continuation, tool/provider calls, or any execution. Reported reason labels
are metadata, not permission or instructions.

Response.blood base includes verified pending ToolUsage overlay and must be
integrated after that slice. Conditional canonical inventory coverage 13
sites/26 dimensions; no Blood compiler yet.

Verified exact candidate bbb03279 (tree fd6f22d0), 5 frozen dependencies,
scoped/full workspace check pass, lint zero, uncached native 199/199.
Actual freestanding Wasmtime invoke returned 1, zero imports, 833439
bytes (gzip 243880), SHA256
300fc1f9aa9c6062098504f7c43719708661ea84f52a096e546cac73991860cc.
Actual merged ledger passes 13 sites/26 prior-unassessed dimensions
against 8695 canonical targets. Test-only needless clone removed; latest
overlay includes correction, source snapshot stable from native through WASM.
