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

## Actual scoped native and WASM verification
Exact base 232e1543c4dd8a8a6ec6e90be182796730fa4008 tree
5fc1ba38a145d7c0088b05e1b3fcda95139685b6. No source corrections
required. Blood 0.0.30 frozen dependencies 5, scoped operation and external
consumer check PASS, lint 0, uncached Native 4/4, actual Wasmtime invoked
export 1 imports 0 raw613159 gzip192125 SHA256
9cde5b46c8ec512071bdb63a007a1859c474dae0e6d3eac376b0ff363fe8b038.
Source checksums unchanged native through Wasm.

## Actual Vercel reference
Public npm metadata, exact @ai-sdk/anthropic4.0.129, ai7.1.23,
@ai-sdk/provider4.0.43 / provider-utils5.0.99 / zod4.6.7 already locked.
Integrity sha512-Bixti1snxuuFjZ9gEl9kfBqj70usLhn4eWxopEdHGQR/KHD3fXjZ6/+F/FJVQ6FO3QScyhIKX1XqpbVHFKdosg==.
The local pnpm12.4.2-generated dependency.patch proposes package.json +1
line and pnpm-lock.yaml +15 lines (one direct dependency, no other version
changes). Root may consolidate this with other provider dev dependencies.
This is separate from the source overlay. The actual adapter's schema,
provider version-header logic and prompt converter were reviewed.
The test runs real SDK with mocked Fetch, blocked global Fetch, no
execute callback, fixed tool result explicitly passed in replay. Both SDK
request objects asserted exactly, including anthropic-version, user/assistant
tool_use/user tool_result and eager_input_streaming=true. Native body
intentionally uses string user content, no SDK default tool_choice,
and a buffered second request; SDK sends typed text block content,
tool_choice auto and both turns streamed. Semantic call ID, argument
fragments, result, answer, input/output tokens match. SDK reports derived
total 13/17; Native Anthropic usage keeps native input/output counts
without fabricating a total field. HTTP529 failure reported without retry.
Node24.24, TypeScript7.0.2 noEmit PASS, Vitest5.1.2 scoped 2/2 PASS.
No official SDK runtime claim (official pinned source reviewed; Vercel SDK
executed), no provider access or arbitrary tool execution.
