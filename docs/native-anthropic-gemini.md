# Anthropic Messages and Gemini GenerateContent wire foundations

The `wood.api.anthropic` and `wood.api.google` packages expose native wire
decoders and typed views. They depend only on portable wire utilities (no
transport, authentication, tool execution, or provider routing).

## Source references

- [Anthropic Messages create](https://platform.claude.com/docs/en/api/messages/create)
- [Anthropic streaming Messages](https://platform.claude.com/docs/en/build-with-claude/streaming)
- [Gemini GenerateContent reference](https://ai.google.dev/api/generate-content)
- [Gemini GenerateContent REST endpoint](https://aistudio.google.com/api-reference/generate-content/generate-content)

## Implemented coverage

| Concern | Anthropic Messages | Google Gemini GenerateContent |
| --- | --- | --- |
| Request | Model, max tokens, ordered role/content, optional system/tools/config | Contents, ordered parts, optional systemInstruction, generationConfig/tools |
| Response | Message identity, blocks, stop reason and usage | Candidates, ordered parts, open finish reason, prompt feedback, usage |
| Streaming | JSON event payloads, start/delta/stop, partial tool JSON, partial usage, error, unknown event | Same response shape for normal and streamed chunks; blocked and usage-only responses accepted |
| Tools | Tool use/result and server tool use; nested input/result payload retained | Function calls/responses and server tool call/response; nested data retained |
| Reasoning | Thinking/signatures, redacted data, thinking/signature deltas | Thought flag and opaque thoughtSignature |
| Errors | Message error envelope; error event | Google error envelope with status and details retained |
| Extensions | Unknown role, content and event discriminators | Unknown role, finish reason and Part data fields |

All views retain the authoritative JSON. Encoding promises semantic round
trips, not identical source bytes. Unknown keys, nested extensions, numeric
lexemes and array order are retained by the existing wire parser. Accessed
known fields reject duplicates; optional getters return a three-state
`FieldPatch` instead of applying defaults. Known invalid types are rejected.
Provider-specific opaque content still needs provider-aware handling before a
cross-protocol encoder can use it.

Anthropic treats a zero `max_tokens` as a deliberate wire value. A final
message requires usage input/output counters; initial stream messages and
later usage deltas may be partial. Tool JSON deltas are strings, not standalone
JSON documents. Gemini model identity is normally bound in the REST path;
a body model field is not required. A Part accepts at most one recognized,
non-null data member; orthogonal thought metadata and unknown future fields
are not counted. Null recognized members remain present in the wire document.

The decoders are representative wire contract validation, not exhaustive
provider API validation. They do not enumerate every beta content block,
nested tool extension, safety/grounding schema or provider business rule.
Nested subtype data may remain raw. Unsupported/unknown data is not
automatically translated. The Gemini stream format has no Anthropic-style
event discriminator; the HTTP/SSE framing and normalized collection layers
must own that difference. No credentials, live API requests or paid inference
were used.

## Anthropic Count Tokens

Separate native `MessagesCountTokensRequest` and `MessagesCountTokensResponse`
DTO files describe `anthropic-messages-count-tokens` (the stable Wode API ID).
The request requires model/messages, not generation `max_tokens`, and retains
structured messages/system, tools and opaque extension fields. `cache_control`,
`speed` and `output_config` distinguish absent/null/open values. Selected known
nested fields are validated; unknown variants and raw values are preserved.
The response contains exact unsigned `input_tokens`: a server estimate, not
message generation usage, an offline tokenizer or billing accounting. SDK
`user_profile_id`/`workspace_id` are header parameters rather than body controls.
Server-side tool and image/document eligibility is not validated by these DTOs.

References: [Anthropic Count Tokens REST](https://platform.claude.com/docs/en/api/http/messages/count_tokens),
[pinned official TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript/blob/36669d1d1fb1e2fc17c687b97b3cf6291d5ee919/src/resources/messages/messages.ts),
[pinned Wode schemas](https://github.com/wenerme/wode/blob/5d8bc810ee90aa19db0f01e6ce666dbc79c1a5e8/packages/wener-client/src/api/anthropic-messages/schema/AnthropicMessagesSchema.ts).
No HTTP, server admission, paid call or new SDK dependency.
