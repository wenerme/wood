# Anthropic schema track

Sources reviewed 2027-01-02: pinned [official Python SDK d95e7cf](https://github.com/anthropics/anthropic-sdk-python/tree/d95e7cfb36b3e0096bb969283ec6e069e849c8b1), [official TypeScript SDK 36669d1](https://github.com/anthropics/anthropic-sdk-typescript/tree/36669d1d1fb1e2fc17c687b97b3cf6291d5ee919), [Messages REST](https://platform.claude.com/docs/en/api/http/messages/create), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [Count Tokens](https://platform.claude.com/docs/en/api/http/messages/count_tokens). See the scoped stable [machine inventory](../../fixtures/schema-inventory/README.md) and [overview](README.md). SDK header parameters `user_profile_id` and `workspace_id` are not request-body controls.

Stable SDK Create includes 17 body names including stream (model, messages, max_tokens required); `temperature`, `top_p`, `top_k` historical/other compatible fields are preserved as opaque extensions rather than interpreted as current stable body fields. The final Message has 11 names including discriminator; Usage 10. The new typed request/response explicitly own those top-level names and selected strongly typed scalar/presence/role/stop/count and message/content fields. Complex named options and usage detail DOM are partial, not full nested DTOs. Text and ToolUse block typed; known other and future variants opaque. Input and output block families will diverge as direction-specific shapes are completed; final Usage does not substitute for partial stream usage.

Official stable input block variants include text, image, document, search_result, thinking/redacted_thinking, tool_use/tool_result/server_tool_use, web search/fetch and code/bash/editor/tool search results, container upload. Output differs. Current 22 versioned tool declaration types and four tool-choice tags (auto/any/tool/none), six raw stream event types and five current delta variants (including citations) require separate typed DTOs: MessageDeltaEvent and ContentBlockDeltaEvent now model two envelopes; text/input_json/thinking/signature delta variants are typed, citation subtype is now a typed open union and unknown tags remain opaque. MessageDeltaUsage requires cumulative output_tokens and uses presence-aware optional counters, with stream-only partial server-tool counters; ping/error are transport events, not all included in SDK RawMessageStreamEvent. Open stop reasons and unknown events must remain preserved. Refusal final response is not an HTTP error.

P0 next: InputBlock vs OutputBlock, image/document sources, ToolResult, server tools, typed Tool declarations, thinking/signature/redacted content blocks, cache/output/citations, exact streaming events/deltas/partial usage and error. Existing count-token native wire definitions stay separate; migrate to public request and input estimate response DTO, not final usage. Beta SDK additions (billing, compaction/context_management, fallback/resumption, MCP, thread, input transformations, tool changes and new stop/delta events) need their own reviewed inventory and not a stable claim.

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
eager_input_streaming, arbitrary object examples and strict. Hosted web search declaration variants are now typed; other hosted tags
remain opaque, not validated or executed. The input schema reuses the portable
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
text, image, document, search result and tool reference; browser_state remains
a named raw compatibility branch, not typed nested coverage. Document source
supports Base64, text, URL, file and nested text/image forms with citation
configuration. Native final Block is still independent. The offline workflow
constructs an assistant ToolUse and matching user ToolResult, preserves explicit
false/null and unknown nested fields, and rejects malformed known content.
No actual provider requests or server-tool execution. Other server tool result families and full stream collection remain priorities.

Thinking and RedactedThinking completed block contracts are identical for the
pinned input and final output models, and share a DTO while remaining separate
union occurrences. Preserve supplied text/signature and redacted data exactly
as strings and in original order; stream fragments remain distinct. No
cryptographic signature validation, decryption or content generation.


The five stable citation shapes (character, page, content-block, web-search,
and search-result) now have individual DTOs with nested extension preservation
and an open Citation union reused by final text blocks and streaming
citations_delta. Replay remains tolerant; explicit input Param-shape validation
distinguishes required nullable document titles and output-only file IDs.
Offline typed tests cover construction, final/stream golden JSON, large ranges,
malformed known fields and unknown tags.

Native hosted web-search declaration versions 20250305 and 20260209,
approximate user location, server_tool_use caller and object input, and
web_search_tool_result success-array/error-object shapes now support the
offline declaration → server use → result/citation → follow-up replay workflow.
Server tool name and caller discriminators are open. No live search, URL fetch,
execution, provider authorization or decision policy is implemented.
Other hosted tools and their result/delta families remain partial.
