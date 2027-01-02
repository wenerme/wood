# Anthropic schema track

The native portable MessageStreamReader now separates HTTP media/status
admission, bounded SSE framing, raw plus typed event decoding, terminal
and cancellation/error semantics from collection. The actual mixed
17-event workflow includes supplied thinking/signature, citations, Unicode
text, tool argument fragments and cumulative usage, followed by explicit
fixed tool-result history construction and a deterministic mocked response.
No tool execution, real inference or automatic continuation. Independent
native/freestanding evidence verifies 31 stream-only coverage dimensions,
including one partial-to-implemented upgrade.


Sources reviewed 2027-01-02: pinned [official Python SDK d95e7cf](https://github.com/anthropics/anthropic-sdk-python/tree/d95e7cfb36b3e0096bb969283ec6e069e849c8b1), [official TypeScript SDK 36669d1](https://github.com/anthropics/anthropic-sdk-typescript/tree/36669d1d1fb1e2fc17c687b97b3cf6291d5ee919), [Messages REST](https://platform.claude.com/docs/en/api/http/messages/create), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [Count Tokens](https://platform.claude.com/docs/en/api/http/messages/count_tokens). See the scoped stable [machine inventory](../../fixtures/schema-inventory/README.md) and [overview](README.md). SDK header parameters `user_profile_id` and `workspace_id` are not request-body controls.

Stable SDK Create includes 17 body names including stream (model, messages, max_tokens required); `temperature`, `top_p`, `top_k` historical/other compatible fields are preserved as opaque extensions rather than interpreted as current stable body fields. The final Message has 11 names including discriminator; Usage 10. The new typed request/response explicitly own those top-level names and selected strongly typed scalar/presence/role/stop/count and message/content fields. Complex named options and usage detail DOM are partial, not full nested DTOs. Text, ToolUse, Thinking, RedactedThinking, ServerToolUse and WebSearchToolResult blocks are typed; unsupported known and future variants remain opaque. Input and output block families retain distinct unions, sharing explicitly compatible replay DTOs; final Usage does not substitute for partial stream usage.

Official stable input block variants include text, image, document, search_result, thinking/redacted_thinking, tool_use/tool_result/server_tool_use, web search/fetch and code/bash/editor/tool search results, container upload. Output differs. Current 22 versioned tool declaration types and four tool-choice tags (auto/any/tool/none), six raw stream event types and five current delta variants (including citations) require separate typed DTOs: MessageDeltaEvent and ContentBlockDeltaEvent now model two envelopes; text/input_json/thinking/signature/citations delta variants are typed, including all five stable citation subtypes; future tags remain opaque. MessageDeltaUsage requires cumulative output_tokens and uses presence-aware optional counters, with stream-only partial server-tool counters; ping/error are transport events, not all included in SDK RawMessageStreamEvent. Open stop reasons and unknown events must remain preserved. Refusal final response is not an HTTP error.

P0 next: remaining server-tool result families (web fetch, code execution/bash/editor/tool search, container upload), remaining hosted tool declarations, cache/output refinements, exact stream-start/stop/error events and stream collection. Existing count-token native wire definitions stay separate; migrate to public request and input estimate response DTO, not final usage. Beta SDK additions (billing, compaction/context_management, fallback/resumption, MCP, thread, input transformations, tool changes and new stop/delta events) need their own reviewed inventory and not a stable claim.

P1: Messages Batches routes (create/list/retrieve/delete/cancel/results); results use returned `results_url` and JSONL, not SSE. Distinguish processing state, item outcome and native Message/error. Then Models, Files, Skills and other beta families. Endpoint inventory does not imply clients or implementation. No network, credentials or paid inference was needed.


The typed Messages request now owns ToolChoice (auto, any, tool, none) and
ThinkingConfig (enabled, adaptive, disabled, between_tools) as direction-specific
native fields, not as parallel raw helpers. Budget counts are exact; model
specific admission minima/maxima and tool invocation policy are separate.
Explicit null on optional parallel-tool-use booleans is retained for tolerant
wire compatibility despite the SDK's non-null optional typing. Other and future
tags remain open extension bags.


The stable custom tool declaration now has typed name, input JSON Schema
object, optional custom discriminator (including omitted or null), open typed
caller identifiers, cache control, defer_loading, description,
eager_input_streaming, arbitrary object examples and strict. Hosted web-search declaration versions are typed as described below; other
hosted tags remain opaque, not validated or executed. The input schema reuses the portable
wood.jsonschema package without host dependencies. No provider-specific
schema validation or tool authorization is implied.


InputContent and InputBlock now separate Messages request/context blocks
from final response Block, reusing compatible text/tool-use DTOs. Image
supports Base64, URL and file references with typed media type, cache control
and transformations; the rest of input/output block union coverage remains
partial. No file upload, URL fetch, decoding, provider runtime policy or
output-image support is implied. Request.system retains its original
compatibility projection pending separate system-role refinement.

Input-only ToolResultBlockParam supports typed result ID, text or content
blocks, cache control, is_error, open status, and toolset name. Content includes
text, image, document, search result and tool reference; browser_state now has typed supplied result metadata (tab inventory and four change record variants), preserving optional/null and unknown fields. Static consistency checking is explicit and does not perform resource verification or support browser actions. Document source
supports Base64, text, URL, file and nested text/image forms with citation
configuration. Native final Block is still independent. The offline workflow
constructs an assistant ToolUse and matching user ToolResult, preserves explicit
false/null and unknown nested fields, and rejects malformed known content.
No actual provider requests or server-tool execution. Remaining server-tool result families and full stream collection remain priorities.

Thinking and RedactedThinking completed block contracts are identical for the
pinned input and final output models, and share a DTO while remaining separate
union occurrences. Preserve supplied text/signature and redacted data exactly
as strings and in original order; stream fragments remain distinct. No
cryptographic signature validation, decryption or content generation.


### Stable citations and hosted web search

The five stable citation variants `char_location`, `page_location`,
`content_block_location`, `web_search_result_location` and
`search_result_location` now have public typed DTOs, shared by final text
and `citations_delta`. Decode and encode preserve omitted/null titles,
exact indices, opaque encrypted index strings and unknown fields. The
shared input replay representation preserves output-only document `file_id`;
`Citation.validate_param_shape` is an optional check of the pinned SDK
Param contract (title is required nullable, document file_id is output-only).
It does not discard data or verify citation ranges, document ownership,
content authenticity or URLs.

Hosted web search is a complete offline wire workflow: typed declarations
for `web_search_20250305`, `web_search_20260209` and
`web_search_20260318` (the last adds `response_inclusion`), typed
`server_tool_use` (required object input, distinct from client ToolUse),
and `web_search_tool_result` (success array or error object). The actual
caller object union is distinct from allowed-caller IDs in declarations.
Result content preserves encrypted content, page age, URLs, failure codes
and future variants; a hosted failure is message content, not an HTTP
error. Input and final-output block unions support replay of both server
blocks, with explicit input cache-control and tolerant output-null caller
policy. The native fixtures construct a declaration, server call, result
and citation, replay all three blocks in a subsequent request and verify
exact IDs and opaque content.

The machine ledger marks only typed-read and typed-construct claims for
the reviewed wire declarations, fields and variants. It does not assert
complete protocol coverage, provider-side validation, live search,
encrypted content processing, code execution, or full stream collection.
In particular, typed web-search results do not make every server tool
result family or lifecycle event typed.

Native Messages streaming now has a focused `MessageStreamEvent` union and
bounded `MessageCollector`. The pinned SDK
`d95e7cfb36b3e0096bb969283ec6e069e849c8b1` accumulator appends text/thinking,
assigns the latest signature rather than concatenating it, and overwrites
cumulative usage counts. Omitted or null optional usage and container
updates retain the previous snapshot; required output totals replace,
never add. Stop-field explicit null clears, omitted wire fields do not
invent an update. Client and server tool-input fragments concatenate and
are strictly decoded only at block stop (unlike SDK partial parsing);
exact numbers survive and nothing executes. Interleaved contiguous
block starts and per-index deltas retain arrival order; start-snapshot
content is fixed rather than inferred active. Known wrong-kind and
out-of-order events, invalid final tool JSON and exceeded bounds reject.
EOF before stop, cooperative cancellation, provider fault and unknown
mutation have distinct outcomes and preserve all accepted events, but
do not expose a fabricated final message. Static opaque blocks can be
replayed without mutation; unrecognized events/deltas or unmodeled
message/usage delta extensions prevent definitive reconstruction.
This is not SSE framing, normalized GenMsg collection, partial JSON UI
preview, transport cancellation, cryptographic signature verification,
or full provider admission.

Hosted Web Fetch now has four stable `WebFetchTool` versions
(20250910, 20260209, 20260309, 20260318); the latter two own
`use_cache`, and the latest owns `response_inclusion` as an open enum.
URL source policies preserve all/none/only/except and named tool
references, with optional strict Param checks (user input supports
all/none; nonnullable policy fields cannot be explicit null).
The result distinguishes a returned document and the ten documented
error codes, preserving future tags and nested extensions. Returned
`FetchedDocument` has the narrower PDF/text source union and
required enabled value in present citation config. The replay
`WebFetchToolResultParam` uses the wider existing input
`DocumentBlockParam`; field-wise `to_param` rejects reserved extension
collisions across directions rather than deleting fields.
The typed native stream collector can retain the returned result as a
static content block. SDK source pin
`d95e7cfb36b3e0096bb969283ec6e069e849c8b1`. These are wire
contracts: no URL fetch, permission enforcement, MIME/body decoding,
cache access, or model/tool execution is performed.

Hosted Tool Search now represents both stable regex/BM25 tool declarations,
including the 20251119 version tag and documented unversioned aliases.
The declaration owns allowed callers, cache control, defer loading and
strict flags, with optional Param nullability checks. Returned
`ToolSearchToolResult` distinguishes ordered reference results and four
documented error codes with optional error message; unknown future result
tags and nested extensions survive. The output `ToolReferenceBlock`
has a tool name, while the replay `ToolReferenceBlockParam` and
`ToolSearchToolResultParam` additionally permit input cache control.
Field-wise `to_param` rejects reserved extension collisions across
directions. The offline workflow declares a deferred custom tool,
replays the returned tool references, and preserves arrival order
(including duplicate reference names). Native collection treats a
static result as a content block. Source: Anthropic SDK
`d95e7cfb36b3e0096bb969283ec6e069e849c8b1`. No discovery query,
regex/BM25 engine, runtime tool lookup, permissions or execution.

The stable Code Execution wire family now covers four declaration versions
(20250522, 20250825, 20260120, 20260521), plain and encrypted result
branches, ordered output file references, signed i64 return codes,
stderr/stdout strings and four known error codes with open fallback.
Opaque encrypted stdout is never interpreted. The output
`CodeExecutionToolResult` and replay `CodeExecutionToolResultParam`
share native content but differ in input-only cache control. Stable
`ContainerUploadBlock` and its Param similarly preserve an opaque
file ID and input cache control; the field-wise replay conversion
rejects extension collisions. A native collector can retain static
results as typed blocks. SDK source pin
`d95e7cfb36b3e0096bb969283ec6e069e849c8b1`. Native fixtures
are wire-data examples only: no code interpreter, decryption, upload,
file access, provider calls or tool execution. Bash/text-editor-specific
result families remain outside this slice.

The independent encrypted-result/file-reference replay probe also executes
as a native consumer and a freestanding WebAssembly export. It constructs
and round-trips the returned/replayed result, exact encrypted string,
file IDs and zero return code, including a container upload Param
reference. It does not load the referenced file or execute/decrypt anything.

Stable Bash and Text Editor returned-result wire families are now typed.
Bash preserves ordered file references, signed i64 return code, stderr,
stdout and five documented error codes. Text Editor distinguishes create
(boolean update flag), view (opaque string content, open text/image/pdf
file type, optional signed line metadata), replace (optional ordered lines
and signed counts/offsets), and five error codes with optional message.
The result envelope shares native content with its replay Param but only
the latter owns cache control; field-wise replay rejects reserved
extension collisions. Unknown tags and nested fields survive, and the
native collector retains static result blocks without interpretation.
The pinned stable SDK source is
`d95e7cfb36b3e0096bb969283ec6e069e849c8b1`; no beta variants or
additional tool declaration are implied. The native and freestanding WASM
consumer validates Bash file-reference and PDF-view wire replay only.
There is no shell, interpreter, path resolution, file read/write,
content decoding or editing capability in these DTOs.

Stable Messages request structured output now uses public OutputConfig,
OutputEffort and OutputFormat DTOs. Metadata has an opaque optional user_id.
Both retain absent/null, unknown fields and future effort/format identifiers.
The json_schema branch requires a JSON Schema object and reuses the portable
wood.jsonschema representation and duplicate-key policy; no full provider
schema validation or constrained generation is implemented. The independent
native and freestanding WASM probe constructs and reads the request, verifies
exact schema numbers, and preserves explicit-null metadata. Count-token raw
accessors and generation-response behavior are unchanged.

Stable Count Tokens now has independent public CountTokensRequest and
CountTokensResponse DTOs with direct DOM bridges to the original raw
wrappers; no encode/reparse cycle and no change to legacy raw admission.
Request uses the same typed MessageParam, CacheControl, OutputConfig,
ThinkingConfig, ToolChoice and ToolDeclaration contracts where the pinned
stable SDK uses the same types. Its speed is an open string and system
retains the legacy compatibility projection; complete nested union coverage
is not claimed. Generation-only metadata, max_tokens and stream fields are
not Count Tokens fields; unknown body extensions are preserved, not treated
as supported parameters. The raw-to-typed projection can reject malformed
nested known fields intentionally tolerated by the raw adapter. Response is
an exact input-only server estimate, not final Usage or billing accounting.
Offline native and freestanding WASM fixtures verify direct construction,
typed projection, exact count beyond JS safe integer, and explicit absence,
null and unknown field behavior; no live token-count request was made.

Stable prompt-cache diagnostics are now explicit separate request
DiagnosticsParam and response Diagnostics DTOs. The request's optional or
explicit-null previous_message_id supports first-turn opt-in and later
comparison reference. The response's optional/null cache_miss_reason keeps
pending diagnosis distinct from known reasons. Four change categories
(model, tools, system, messages) carry exact nonnegative input-token
estimates, while previous_message_not_found and unavailable do not require
a count. Future tags and extension values remain open; known malformed
fields and reserved collisions fail typed admission. This does not infer
cache hits, billing, cache performance or provider decisions. Offline
native and freestanding WASM tests exercise direct request and response
construction and the exact tool-change estimate, with no provider call.


Final Usage now exposes typed cache creation TTL counters, output token
reasoning details, server-tool usage and open service tier/speed. The
collector replaces each non-null server-tool/details snapshot as an entire
value like the pinned SDK, not per-field accumulation or summation. Partial
legacy snapshots preserve absent/null/count and a strict opt-in final
completeness check is separate. Exact large counters and unknown nested
extensions survive. No billing calculation, tool execution or live provider
support is inferred. Independent native and freestanding fixtures exercise
construction and collection; 19 reviewed SDK site claims were added or
upgraded rather than treating partial snapshots as complete usage.


The native Container selector/config and request-side skill parameters now
have distinct typed representations from the returned Container and resolved
skill versions. Tolerant returned timestamps preserve lexical values and sparse
legacy snapshots; explicit final-shape validation is separate. Native refusal
stop details preserve known category metadata and future variants, including
on MessageDelta, without policy decisions or provider-side execution. Independent
native and freestanding fixtures verify the schema contracts and the existing
collector behavior. The 38 additional reviewed canonical SDK sites are not
claims about container provisioning, skill execution or refusal policy.


Create and CountTokens now share typed cache control and requested speed, with
request-specific service tier separated from observed Usage enums. Optional
strict shape validation retains tolerant missing/null and future tags on read.
The pinned SDK's user_profile_id and workspace_id are HTTP headers, not JSON
body fields; no body coverage or credential handling is claimed. Thirteen
reviewed canonical SDK sites were added or upgraded with native and portable
fixture evidence.

The nine pinned shared API error categories now use native open error DTOs
and an envelope preserving future categories and extensions. Legacy raw
and stream error representations reuse canonical validation through typed
adapters, while collector faults preserve their existing wire behavior.
Forty-six new SDK sites and two previous partial sites are independently
verified; this does not implement retry decisions or provider requests.

Native Memory and Wait tool declarations now have typed version/name
and configuration fields using the existing cache, caller and examples
codecs. Inert history fixtures exercise running and completed tool results
without executing storage, scheduling or waiting. Twenty-three new reviewed
SDK sites have independent typed and portable codec evidence.

Four documented versioned client-tool declarations (one shell declaration
and three text-editor versions) now have native typed configuration and
exact version/name semantics. Earlier variants retain opaque extensions,
latest editor supports its documented nullable character limit, and future
tags stay open. These are inert protocol declarations, not command or file
execution. Sixty-one additional SDK sites have independently verified
Native and WASM evidence.

Native ToolUseBlock caller and cache-control metadata now reuse typed
provider contracts. Opt-in input/output shape validation distinguishes
replayed request blocks from returned blocks while retaining the tolerant
legacy wire path for partial/provider-specific documents. Twenty-five
additional SDK sites have independent typed consumer fixtures; tool input
is data only and no tool execution is implied.

The system text array has an additive typed representation using native
TextBlock/cache-control DTOs, with explicit strict role/shape checks.
Existing broad Content.Blocks construction and tolerant forwarding remain
supported; documented all-text arrays decode to the typed alternative.
Twenty new reviewed SDK sites and two previous partial sites have native
and portable fixture evidence; raw legacy variants are not credited.

Native response continuation uses `Response.to_param()` and
`Block.to_param()`, covering all twelve pinned ContentBlock variants while
retaining ordered content and preserving unknown future output blocks.
Input-only opaque tags fail rather than being silently reclassified.
Envelope usage, identifiers and extensions remain on the original response.
The independent consumer, complete typed replay golden and WASM probe
verify this projection; it does not imply complete nested schema coverage
or automatic tool execution.
