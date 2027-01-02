# Native Anthropic assistant message projection

Official SDK d95e7cfb36b3e0096bb969283ec6e069e849c8b1:
https://github.com/anthropics/anthropic-sdk-python/blob/d95e7cfb36b3e0096bb969283ec6e069e849c8b1/src/anthropic/types/message.py
(blob c1f8dd55ebf8873e2b66e059e3e47b96e64b6345) Message.to_param maps
only assistant role and content into request. A separate official native
ContentBlock union lists the 12 variants already represented in Wood.
Wood directly maps all 12, preserving order and shared DTO fields; distinct
output/Param types use existing collision-checked to_param methods. Unknown
future output tags remain opaque; known input-only tags received as opaque
output are not silently reclassified. Existing original Response retains
envelope extensions, usage, stop metadata, IDs, etc. No schema conversion
claims strict provider admission: output-only citation fields, nullable
caller values and opaque extensions remain as received, and strict checks
are separately available. No actual provider, tool, filesystem or process
execution, no policy to auto-replay or act on model output.

Conditional coverage limited to explicitly constructed/read output union and
Message content/type/assistant role; no nested full completeness claims.

Official ContentBlock source:
https://github.com/anthropics/anthropic-sdk-python/blob/d95e7cfb36b3e0096bb969283ec6e069e849c8b1/src/anthropic/types/content_block.py
blob a0baaeb69bab7c74ae6e6aa9613f3381ad416811 confirms the exact 12
output discriminated variants.

Verified exact candidate e35ff69f (tree 814ef468), 5 frozen dependencies,
scoped/full workspace check pass, lint zero, uncached native 113/113.
Freestanding wasm32-unknown-unknown actual Wasmtime invoke returned 1,
zero imports, 823028 bytes (gzip 246287), sha256
81f3b9fe0e95c0178fe526c65d2d017239a359367d0461652de15039d13af8a9.
Actual merged ledger passed 16 sites / 32 dimensions (26 unassessed, 6
partial upgrades) against 1810 canonical targets. No source corrections;
all Blood source hashes stable between native and WASM.
