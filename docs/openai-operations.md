# OpenAI operation declarations

`wood.api.openai.operations` binds native Chat Completions and Responses definitions to `wood.req`. It is a capability-free consumer of the native wire models and request contract, not a `wood.api.openai.client` wrapper or an HTTP dependency. `wood.api.openai` remains independently useful without request/transport definitions.

The declaration functions `chat_operation(stream)` and `responses_operation(stream)` preserve the endpoint identifiers from the native metadata. Operation path segments are relative to a configured API prefix; `default_client()` uses `https://api.openai.com/v1`, while OpenAI-compatible deployments may supply their own versioned prefix. The operation declares POST, JSON or stream response format, and a conservative non-idempotent replay hint.

`prepare_chat(client, options, native_request)` and `prepare_responses(...)` use the validated native wire document as JSON body. The `stream` field selects the response format; absent/null/false select ordinary JSON, true selects streaming. The operation determines the method and typed body, superseding caller `Options.method` and `.body` to prevent accidental divergence between the declaration and validated native schema. The reusable configuration and caller options still control URL prefix, credentials through header edits, other headers, query, metadata and timeout. No credential discovery, logging, retry or live calls are included.

For typed consumers, `prepare_typed_chat` and `prepare_typed_responses` bind the
DTO's `to_value()` directly without serializing and reparsing a legacy wrapper.
`decode_typed_chat` and `decode_typed_responses` return public response DTOs
through `Response.decode`. Typed Responses uses the typed contract, not every
legacy opaque-wrapper assumption. Both routes preserve HTTP bytes, status and
error behavior, and select the appropriate streaming transport. Existing raw
prepare/decode entry points remain available.

Application composition:

1. Decode or construct the native request using its provider-specific wire API.
2. Supply a `wood.req.Client`, per-operation options (including any authorized header edits) and the native request to the selected prepare function.
3. For ordinary requests, supply a `wood.req.Transport` effect and call `wood.req.execute(request)`. For streaming, supply `StreamTransport` and its consumer sink and call `wood.req.stream(request)` instead.
4. For ordinary responses, `decode_chat(raw)` and `decode_responses(raw)` return an `Outcome<T>`. Every variant retains the original HTTP status, all headers and exact response bytes. `Success` includes a native typed response; `HttpError` includes a native provider error where valid, and otherwise leaves its optional typed error absent (for example, an HTML gateway response). `InvalidBody` identifies invalid UTF-8 or invalid native body after a successful HTTP status. Transport errors remain distinct typed effects. A successful HTTP Responses object whose native `status` is failed or incomplete remains a valid native response; callers must inspect that status explicitly.
5. For streaming responses, real transport implementations own resources/cancellation and deliver byte chunks. SSE framing and native event decoding (`decode_chat_chunk`, `decode_responses_event`) remain separate from this operation binder; this milestone does not claim a live native SSE pipeline.

This package deliberately implements operation definitions, not a second request framework or full client class. The nested package `pkg/api/openai/operations` has an independent declared dependency boundary; pinned Blood 0.0.30 discovers it with the workspace's recursive `pkg/**` member rule. Its dependencies are the OpenAI wire package, wire field semantics and the portable request contract.

Validated offline: `blood check --all-errors`, `blood lint` (0 findings), `blood test wood.api.openai.operations` (7 tests, including four direct typed cases). Tests use locally injected transport services with synthetic bodies and token strings, check exact encoded body and endpoint, retain unknown fields/large integers, distinguish HTTP/provider failures, and select/execute the byte-stream transport with both Chat and Responses. No network execution or real credentials are required. These focused native tests do not establish actual HTTP, TLS, or browser streaming behavior.

The independent `examples/typed-openai-operations` package constructs request
DTOs and uses injected ordinary and streaming transports against golden offline
wire documents. Native tests and freestanding WASM both exercise that same
example, without a provider client or network connection.
