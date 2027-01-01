# Protocol coverage (2027-01-02)

| Scoped official SDK inventory | Modules | Declarations | Field sites | Variant sites |
|---|---:|---:|---:|---:|
| OpenAI Chat | 64 | 142 | 354 | 327 |
| OpenAI Responses | 371 | 1,266 | 3,569 | 3,860 |
| Anthropic Messages stable seeds and closure | 266 | 301 | 867 | 642 |

These are pinned SDK AST declaration facts, not unique wire types, endpoint denominators or a completion percentage. Scope/provenance and per-dimension evidence: [inventory](../../fixtures/schema-inventory/README.md). `just schema-inventory` reports actual reviewed claims across declaration, field and variant sites. Unknown passthrough, public raw DOM and metadata do not count as fully typed.

The independently recorded endpoint denominator is 6 Chat, 7 Responses, 2 stable Messages plus 6 P1 batch methods. Current reviewed field-site typed construct/read claims: Chat 28 independently reviewed implemented and 30 partial; Responses 5 implemented and 36 partial; Anthropic 11 implemented, 12 partial construct / 14 partial read (includes prior view evidence). All other field sites unassessed, no declaration marked wholly implemented. These are conservative reviewed evidence claims, not a percent of unique wire fields.

Initial DTO prototype coverage is intentionally separated from the broad inventory:

- **Chat**: all 37 Create names represented as named public DTO fields (simple scalar/number/signed seed/stop/string-array fields typed; complex tool/config/moderation/metadata remain named raw shapes). Message role, text/refusal parts, content string/list, name/refusal/tool call ID typed; nontext remains opaque/partial; function/custom tool declarations and fully formed calls, choices and allowed named references are typed. Final Response has all 10 top-level names, typed message/choice/usage counts and detail DTOs; moderation, metadata, logprobs, response annotations/audio remain partial. No new typed Chunk DTO. Legacy raw Chat and existing SSE collector remain supported. See [OpenAI track](openai.md).
- **Responses**: all 35 Create and 39 Response names represented; nested input message, text/image/file, function call, output message/text/refusal and usage/detail DTOs are typed, many complex named fields remain raw shape. Seven endpoint metadata definitions, not seven implemented operations. Actual input/output/stream/WS inventory and gaps [here](../schema-openai-responses-inventory.md); typed events, compaction, retrieve/cancel/delete operations, input items/count pending.
- **Anthropic Messages**: 17 stable wire body names (SDK also exposes two header options; model/message/max_tokens and selected scalar/list/content fields typed), 11 final message names including fixed discriminator, 10 Usage names; Text and ToolUse currently typed, complex configuration, citations/server tools, image/documents, thinking/signatures, tools and most content/event branches still raw/opaque. Separate strict directional input/output and streaming delta required. Count Tokens raw DTO remains, typed count contract and batches pending. See [Anthropic track](anthropic.md) and [native protocol notes](../native-anthropic-gemini.md).

This is an initial S1 validation slice, not completed P0. Freestanding external consumer constructs and modifies DTOs at `examples/schema-typed-wasm`; normal Native/WASM CI exercises existing legacy fixtures plus new tests. Prioritize actual nested OpenAI and Anthropic P0 tool/content/reasoning/event coverage next, alongside independent woctl/Service work.
