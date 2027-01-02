# Protocol coverage (2027-01-02)

| Scoped official SDK inventory | Modules | Declarations | Field sites | Variant sites |
|---|---:|---:|---:|---:|
| OpenAI Chat | 64 | 142 | 354 | 327 |
| OpenAI Responses | 371 | 1,266 | 3,569 | 3,860 |
| Anthropic Messages stable seeds and closure | 266 | 301 | 867 | 642 |

These are pinned SDK AST declaration facts, not unique wire types, endpoint denominators or a completion percentage. Scope/provenance and per-dimension evidence: [inventory](../../fixtures/schema-inventory/README.md). `just schema-inventory` reports actual reviewed claims across declaration, field and variant sites. Unknown passthrough, public raw DOM and metadata do not count as fully typed.

The independently recorded endpoint denominator is 6 Chat, 7 Responses, 2 stable Messages plus 6 P1 batch methods. The current reviewed implementation counts below are **SDK AST sites**, not unique wire contracts or completion percentages. They intentionally exclude unassessed or partial entries. Run `just schema-inventory` for every dimension and partial/missing counts.

| Implemented sites | Declarations construct/read | Fields construct/read | Variants construct/read |
|---|---:|---:|---:|
| OpenAI Chat | 28/28 | 203/207 | 47/47 |
| OpenAI Responses | 118/118 | 634/674 | 346/342 |
| Anthropic Messages | 139/139 | 539/564 | 364/364 |

Initial DTO prototype coverage is intentionally separated from the broad inventory:

- **Chat**: all 37 Create names represented as named public DTO fields (simple scalar/number/signed seed/stop/string-array fields typed; remaining complex config/moderation/metadata remain named raw shapes). Message role, text/refusal parts, content string/list, name/refusal/tool call ID typed; image URL, input audio, file and their prompt-cache breakpoints are typed; future nontext remains open; function/custom tool declarations and fully formed calls, choices and allowed named references, and nested Chat response formats, stream options, prediction text and requested output audio are typed. Final Response has all 10 top-level names, typed message/choice/usage counts and detail DTOs; moderation, metadata, logprobs, final audio and URL citations now typed; other final fields remain partial. Public typed Chunk/Choice/Delta, partial function/tool arguments and audio expiry support native single-frame codecs; moderation and logprobs still DOM; the existing stream collector is separate. Legacy raw Chat and existing SSE collector remain supported. See [OpenAI track](openai.md).
- **Responses**: all 35 Create and 39 Response names represented; nested input message, text/image/file, function call, output message/text/refusal and usage/detail DTOs are typed, many complex named fields remain raw shape. Native typed reasoning configuration, structured text output formats, flat function declaration/choice and focused reasoning summary delta/done now supported; other tool declarations remain opaque. Distinct compact and input token-count request/response are typed with separate context constraints and compaction item. Seven endpoint metadata definitions, not seven implemented operations. Actual input/output/stream/WS inventory and gaps [here](../schema-openai-responses-inventory.md); remaining typed events, compact/count operations, retrieve/cancel/delete operations and input-item pagination pending.
- **Anthropic Messages**: 17 stable wire body names (SDK also exposes two header options; model/message/max_tokens and selected scalar/list/content fields typed), 11 final message names including fixed discriminator, 10 Usage names; Text and ToolUse currently typed, typed ToolChoice, ThinkingConfig, and CustomTool declaration with cache control and input JSON Schema; input-only Base64/URL/file image sources and transforms, other 21 hosted tools, citations, documents, thinking/signature blocks and most content/event branches remain raw/opaque. Typed message_delta and content_block_delta add cumulative usage, presence-aware optional counters and indexed text/tool JSON/thinking/signature fragments. Citation subtype is raw. Separate strict directional input/output, the rest of the event union, and collection remain gaps. Count Tokens raw DTO remains, typed count contract and batches pending. See [Anthropic track](anthropic.md) and [native protocol notes](../native-anthropic-gemini.md).

This is an initial S1 validation slice, not completed P0. Freestanding external consumer constructs and modifies DTOs at `examples/schema-typed-wasm`; normal Native/WASM CI exercises existing legacy fixtures plus new tests. Prioritize actual nested OpenAI and Anthropic P0 tool/content/reasoning/event coverage next, alongside independent woctl/Service work.


## Google GenerateContent inventory (separate evidence model)

See [official converter inventory](../schema-google-generate-content-inventory.md).
Pinned Google SDK 3.12.0 has a monolithic SDK model and explicit mldev/Vertex
converters. The initial evidence covers nine declarations, fourteen selected
converters, and four synchronous/asynchronous unary/SSE method sites; this does
not add typed schema coverage claims or count SDK-only fields as native wire.
`just schema-inventory` checks the fixture and extraction regressions offline.


The first public Google native request slice adds seven DTOs under
`wood.api.google.generate_content`: Request, Content, Part, Blob, FileData,
FunctionCall and FunctionResponse. The request owns the 14 observed
mldev/Vertex union body names and Part owns the 21 converter names. Text/media
and function portions are typed; complex generation/safety/tool configs,
other server-tool/metadata payloads remain named DOM. Unknown fields and
explicit null/false survive. Model remains path-bound; the raw compatibility
bridge applies the existing validator. No typed final response or mode-specific
provider admission claim is made. Google evidence is not summed into OpenAI or
Anthropic AST declaration counts.

The next typed workflow milestone adds direct Chat operations and tool-result
continuation, Responses function-output directional DTOs and reasoning replay,
and Anthropic client tool-result/document/search/reference content. Named raw
subtrees (including Anthropic browser state and some Responses cache metadata)
remain partial. External Native and freestanding WASM consumer fixtures verify
these contracts; no inference or provider-side tool execution is implied. See
the detailed provider tracks for remaining coverage.

The [reviewed directional wire inventory](../../fixtures/schema-inventory/wire-contracts.md)
complements raw SDK AST declaration-site counts with 24 selected workflow object
occurrences, aliases, union membership and field requiredness. It verifies the
actual inherited request async key from pinned private functional TypedDict
source. Compiled independent witness examples exercise selected typed contracts.
This is a scoped review, not a global coverage denominator.
