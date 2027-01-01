# Text-only normalized request emission

`wood.api.genmsg.adapter.openai.emit_request(request, target, policy)` is a
projection from editable capability IR to a newly built OpenAI Chat or
Responses wire request. It is independent of `Source.native_json`, which
replays an original document on its own protocol. Both emission and rejection
return the original semantic source DOM and explicit path/reason diagnostics.

- Sources: Chat Completions, Responses, Anthropic Messages, and Gemini GenerateContent text-only. Targets: `RequestTarget.Chat` and `RequestTarget.Responses`.
- `LossPolicy.RejectLoss`: any unsupported field rejects the projection.
- `LossPolicy.AllowLoss`: opt-in omission of unmodeled optional top-level
  fields, with a diagnostic at the escaped source-field path. It cannot drop
  message content, tools, reasoning, provider-bound state, storage settings,
  instructions, output-shape constraints, or nested extensions. These are
  blocking diagnostics under either policy. All unmodeled Anthropic or Gemini options
  are blocking because their cross-provider semantics are unverified.
- Explicit model and nonempty message list are required. Developer, system,
  user, assistant roles and ordered text parts are supported. Responses input
  string becomes a user message. Source string content can become a one-part
  array; this is semantic, not byte-for-byte equivalence. Empty text, zero,
  false and null/absent stream or output-token options remain distinct.
- Chat text part `text` maps to Responses easy-input `input_text` for all
  supported roles, including prior assistant messages. Output text, opaque
  values, and provider-bound message IDs/status are not assumed portable.
- Anthropic source requires `emit_request_to_model(request, target, target_model, policy)`.
  The caller explicitly selects the OpenAI model: a foreign identifier is not
  reused. Text message order and `max_tokens` map across; system (including
  structured blocks), stop sequences, thinking, tools, and unknown options
  reject under both policies.
- Gemini GenerateContent also requires `emit_request_to_model`: model in the resource path is not inferred. Ordered user/model text maps to user/assistant; `generationConfig.maxOutputTokens` is mapped while all other configuration, instruction, tool, safety, cached content, opaque/thought-bearing Parts, and unknown fields reject under both policies. Absent/null token limits are distinct; an explicit null or empty generationConfig itself is unsupported.
- The target native decoder validates the generated JSON before successful
  return. Local schema validation does not guarantee hosted model availability,
  runtime acceptance of a token limit, or identical inference behavior.
  No live request, automatic fallback, credential injection, or tool execution.
  An OpenAI-only representative emitted request also ran through the shared
  WASI smoke with Wasmtime 52.0.1; the cross-provider text projection ran natively and through the freestanding wasm32-unknown-unknown protocol-families smoke (Wasmtime returned 1).

References: [OpenAI Responses create, EasyInputMessage and ResponseInputText](https://developers.openai.com/api/reference/resources/responses/methods/create.md)
and [OpenAI Chat Completions create](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create.md).
Open Responses contributed the capability design; outbound native wire choices
follow the applicable target API. Further provider adapters, tool conversion,
reasoning and opaque-state treatment require independent contract coverage.
