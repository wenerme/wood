# Anthropic capability completion / declarative first

Source candidate. Pinned official Anthropic Python SDK
d95e7cfb36b3e0096bb969283ec6e069e849c8b1:
- src/anthropic/types/tool_use_block.py blob 5552bdd91c9c9c7aa3d0fd0f3a87433642508b64
- src/anthropic/types/tool_result_block_param.py blob ff8c88107c7c148794ebecc874b4c5b040fef05d

The existing native schema and collector are reused without a new client or
runtime dependency. wood.api.anthropic.operations adds direct typed
Messages POST declaration with JSON/Stream format and non-idempotent replay
classification. It preserves caller options except operation-owned method
and body, and returns explicit HTTP/native/invalid body outcomes together
with raw status/headers/body. Caller supplies API version as a declared
header; no credentials or hidden provider state. External fixture tests
assert the actual full request bodies, headers, native tool use ID,
fragmented input JSON, explicit assistant replay via Response.to_param,
fixed user tool_result, final usage and text. Buffered and streaming mock
service layers are fixed test implementations; no sockets, arbitrary
tool execution, automatic retry or continuation. Truncated, unknown and
HTTP failure are explicit negative controls. Pure WASM probe reuses
declarative operation and byte framing; native tests exercise Transport and
StreamTransport. No new wire-DTO coverage claim.
