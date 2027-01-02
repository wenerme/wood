# Native Responses returned error metadata

Pinned official SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/response_error.py
blob 7e0d9d13dd2db5812c29039454b3d694551a2997.
Response.error field declared in response.py blob e8855f143d4fc356b5e09e25486174bb35511041.

Native response error DTO owns required code/message, optional nullable
param/type and the nested Misalignment metadata with four open known labels,
optional public text and opaque target. All 21 known error code labels and
four classification values are directly constructible and read; future
labels remain open. Missing/null/empty distinct, unknown fields and duplicate
unknown members preserved; malformed known required fields fail structural
decode. Generic stream error event remains separate (optional string code,
not the required response error code). Raw compatibility wrapper remains.
Opaque review_target and public steer.message are data only: no resolution,
interpretation, access, review, steering, retry, continuation, media,
provider, or tool actions; no policy behavior. Synthetic fixtures use
neutral or opaque values. Source base incorporates previously verified
pending InputTransformation and ToolUsage slices; integrate in order.

Conditional SDK site coverage only until actual check/lint/native/WASM.

## Actual scoped verification
Exact candidate 79a8d41053bebbe564f086bd1c6b62372b708e82 tree
8948a2b90b65d77971805ffb4106bb300b29bef7 verified before overlay.
Pinned Blood 0.0.30, frozen 5 deps; full workspace check passed after
migrating existing operations test assertion to propagate typed encode error.
Scoped lint 0 findings; native openai + operations + external importer
209/209, uncached; actual freestanding Wasmtime invocation=1 imports=0,
851576 bytes gzip248613 SHA256 7e70bd13ede3036794ddce3136f2267806edab7f7b4bc1d20467dd714cf8f039.
Source checksum identical through native/WASM. Actual in-memory merged
coverage checker passed all 42 sites/84 formerly unassessed dimensions.
Logs and WASM: wood-responses-native-error-full-verify.
