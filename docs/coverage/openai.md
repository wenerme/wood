# OpenAI schema track

Pinned [OpenAI Python SDK 3b72e6a](https://github.com/openai/openai-python/tree/3b72e6a13e23e746405fd3fe0b30746cda2c5532) (verified 2027-01-02). Official [Chat create](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [Chat streaming](https://developers.openai.com/api/reference/resources/chat/subresources/completions/streaming-events) and [Responses](https://developers.openai.com/api/reference/resources/responses) define wire intent; SDK-specific convenience, request options and runtime behavior are not DTO fields. See the machine [inventory and coverage](../../fixtures/schema-inventory/README.md), [Responses detailed audit](../schema-openai-responses-inventory.md) and [overview](README.md).

Chat Create has 37 distinct top-level wire names including stream; response and chunk each have 10. The public request DTO now names all Create fields and the response DTO names all response fields. Provider-neutral scalars, signed seed, stop string/list, content string/list, text/refusal parts and exact usage including detailed counters have actual typed construction and parsing. Function/custom tool declarations, function JSON Schema parameters, custom text/grammar formats, full function/custom calls in history/final messages, and named/allowed tool choices now have public typed DTOs. Unknown variants remain raw/extension-bearing; malformed known tool shapes and reserved collisions are rejected. Parameters use `wood.jsonschema.Schema`: duplicate object keys and boolean parameter-schema are refused on this new typed authoring path; the existing raw wrapper is unchanged. Typed streaming Chunk, Choice, Delta, FunctionCallDelta, ToolCallDelta and AudioDelta preserve partial strings and index, optional/null finish reason, usage-only empty choices and expiry-only audio. Token logprobs and moderation replies now have typed public DTOs; unknown future custom tool fragment payloads remain extensions. The legacy raw wrapper still accepts compatible multipart delta content while the typed native string delta deliberately rejects it; this does not prove complete SSE collection. Input image URL, audio and file parts and their prompt-cache breakpoints now have typed DTOs with nested extensions. Role-aware constructors and opt-in structural validation now cover core documented roles; distinct full role-specific DTOs, and additional structured output validation remain gaps; text-part cache control, logprobs and moderation now have focused typed representations. An open native field is not fully typed simply because it has a public DOM property. Final response assistant text is independent of multipart request messages. Keep the old wire API; the new DTO's stronger final-text contract deliberately refuses legacy-compatible multipart response content.

Next P0: distinct Chat request-role variants and media admission, typed tool result/legacy function calls, response format and prediction; stream collector termination and documented audio expiry after finish, including aggregation of typed logprobs and moderation payloads. Official stream schema supports usage-only empty choices, optional finish_reason and partial audio/arguments; do not use final response DTO or force whole JSON at each delta. Add independent stored-completion lifecycle DTOs for list/retrieve/update/delete/message listing; the inventory lists 6 endpoints, not 6 implemented clients. Responses P0 includes route-specific compact, input item pagination, count tokens, retrieve/cancel/delete, state, all documented native input/output/tool/SSE and WS events (see detailed audit). Existing representative adapters and operations remain separate.

P1/P2 (inventory actual upstream before implementation): Models/Embeddings, Files/Uploads, Batches/Conversations, Audio/Images/Videos, Realtime, Vector Stores/Containers; moderation, fine-tuning, admin, evals, webhooks. Continue toward documented coverage rather than freezing the current representative subset.


Responses uses a shared native ReasoningConfig for the wire-identical SDK
request/response scalar and persistent configuration, with distinct request
and response text config wrappers. Flat text/json_object/json_schema formats
support typed construction with the portable JSON Schema representation;
unknown formats remain open. The two reasoning-summary text SSE variants
have a focused typed delta/done codec with exact indices; unrelated event
tags remain in the legacy wire/event path. This does not implement a complete
Responses event union, non-function tool declarations, provider-specific reasoning eligibility or stream
collection.


Chat response_format now has distinct Text, JsonObject and nested JsonSchema
configuration; the reusable schema accepts only object-shaped payloads at this
wire position. Responses uses flat FunctionTool and ToolChoice with explicit
required-nullable parameters/strict on request and permissive absence on
response, typed direct and allowed choices, and raw preservation for other tool
declarations. The pinned Python request tool inherits the wire key `async`
from a private functional TypedDict, which the current AST declaration-site
inventory does not flatten; the DTO and golden fixture include it but it is not
counted as an invented request field site.


Typed Chat stream options, text prediction (string or typed text parts, not
message media) and requested output audio configuration preserve presence and
unknown values. Audio voice can be an open string or custom voice ID object;
codec validation does not test model or voice availability.

The distinct Responses compact request requires a nullable model key and
reuses input, reasoning, cache and flat tool contracts. CompactedResponse
requires its own response.compaction discriminator, exact integer timestamp,
ordered output and usage; compaction output id is required and encrypted
content stays opaque. Other output/item branches are retained under their
existing typed/opaque policy. This is portable schema support, not an
implemented compact operation or automatic context-management behavior.


Final Chat response audio and URL citations now have typed required native
payloads, independent from stream audio fragments (which may omit fields).
Citation indices are exact unsigned wire integers, not computed local offsets;
future annotations remain open. The Responses count route has a distinct
13-field request and exact input-token response. Its context input and tool
wrappers reject the known Create-only direct video/media types excluded by the
pinned context SDK, while preserving nested tool audio and unrelated future
extensions. It does not impose account/model admission or execute a count.

Chat legacy functions, named selection, complete assistant history/final function calls and prior audio ID now have typed fields. The offline multi-turn workflow constructs a tool declaration, reads a final call, appends the assistant call and matching typed tool-result message, and re-encodes. This is a protocol fixture, not model/tool execution or full role/stream policy. Typed Chat and Responses operations bind DTOs directly without a text encode/legacy parse cycle. Raw wrapper operations stay compatible.

Responses input FunctionCallOutput and final FunctionCallOutputItem now have
distinct required-field contracts. Text, image, file, and tool-result audio
alternatives are typed; prompt cache breakpoint remains named raw. Invocation
origin is open (direct/program/unknown). The complete offline call/result replay
uses typed function call, result, and reasoning item, including supplied summary
and opaque encrypted content. It does not run a tool, interpret opaque reasoning,
or assert provider eligibility. The final result requires its own id/status; both input and final result
retain the protocol's optional call_id independently. Legacy raw wrappers retain their
original validation behavior. Further server-tool, reasoning event lifecycle,
and streaming collection remain open.

Chat final and chunk choices now share the native token logprob DTO where the
SDK contract is identical; byte arrays use exact integers 0..255 and preserve
missing/null/empty, logprob number lexemes retain original decimal representation,
unknown nested extensions remain. No stream aggregation is implied. Six focused
Responses lifecycle and two output-item event payloads have native typed decoding;
other/future event tags retain the separate broad legacy decoder. Lifecycle
events do not rewrite nested response status or establish terminal collection.

The shared text content part now owns its typed prompt-cache breakpoint
instead of hiding that known field in extensions. Request moderation is a
distinct native configuration with model, input/output policy and open mode;
it remains distinct from the typed response and streaming moderation reply. Provider execution remains out of scope.

Chat final and stream moderation replies now share a public
`wood.api.openai.chat.ModerationReply` DTO. Input and output each require a
discriminated success/error outcome; successful results have typed ordered
category maps (open names, boolean flags, exact score number lexemes and
open text/image modality arrays). Duplicate map names are rejected during
read and construction; unknown extension fields retain pair order and
duplicates, including nested result/outcome extensions. Unknown future
discriminators are represented explicitly without assuming known fields;
a known discriminator cannot bypass its corresponding required-field codec.
Missing and null moderation remain distinct, and a stream frame with no
choices can still carry moderation. Source: OpenAI Python SDK
`3b72e6a13e23e746405fd3fe0b30746cda2c5532` final and chunk declarations.
These are wire contracts, not moderation execution, score interpretation
or complete stream aggregation.

Responses hosted file-search now has a native `FileSearchTool` declaration
(vector-store IDs, exact-number ranking options and hybrid weights), a
`FileSearchCall` shared by output and replay input, and a `FileSearchResult`
with ordered open typed string/number/boolean attributes. Unknown extensions
and score numeric lexemes remain intact; duplicate attribute keys are
rejected. Known call status labels have an open fallback. Recursive typed comparison and compound filters now use exact numeric
lexemes with explicit unknown tagged alternatives; ranking/score semantics
and provider eligibility are not validated.
Input Param shape restrictions are opt-in so nullable output data can be
replayed without silently deleting it. In-progress/searching/completed
`FileSearchEvent` DTOs describe individual stream frames independently of
typed output-item added/done events; there is no collector or search engine.
The SDK source is `3b72e6a13e23e746405fd3fe0b30746cda2c5532`;
offline fixture replays returned data rather than invoking storage or tools.


The file-search `filters` field now uses a typed recursive native tree:
eight comparison operators and AND/OR compounds. String/number/boolean
scalars and arrays of string/number are distinct variants. Missing and
null outer filters remain distinct. Known malformed nodes and duplicate
reserved fields fail; unknown explicitly tagged nodes preserve opaque
extensions in order. SDK-generated compound child alias contains a generic
object alternative, but this implementation intentionally requires a tag
rather than claiming arbitrary untagged object support. At most 64 typed
nodes along a path are processed; no predicate evaluator, operator-specific
value policy, or real provider invocation.

Chat now offers an opt-in native `RoleMessage` projection over the existing
broad compatibility `Message`: developer/system/tool text-only content,
user text/image/audio/file, assistant text/refusal and optional prior audio,
tool calls, legacy function call and refusal, and the function role's
required-but-nullable result string. Role-specific public construction uses
`Request.from_role_messages`; existing requests can be narrowed using
`Request.role_messages`. The single stored message list and the native
operation binding remain unchanged; no serialized JSON bridge or second
state is introduced. Narrowing rejects known incompatible fields or
nulls not documented by the role, rather than silently dropping them.
Unknown role and part tags remain explicitly representable. The broad
compatibility reader and prior optional role validator are unchanged.
The pinned SDK `3b72e6a13e23e746405fd3fe0b30746cda2c5532` declarations
are the contract reference. This is wire schema shape, not validation
of conversational ordering, tool execution or provider eligibility.

Responses native function streaming has a focused `FunctionStreamEvent` and
bounded `FunctionCollector`: typed argument delta/done and error frames
are combined with existing typed lifecycle and output-item frames. Accept
one already-framed JSON event or a typed event; do not treat this as an
SSE decoder or a GenMsg projection. All accepted frames are retained in
order, including opaque unknown or other native tags. Positive terminal
response is authoritative; track arguments by exact output index and match
its final calls by call ID and compatible item identity, not terminal array
position. The pinned SDK `3b72e6a13e23e746405fd3fe0b30746cda2c5532`
`lib/streaming/responses/_responses.py` accepts final snapshots for unfinished
items; this collector allows a compatible authoritative final argument
suffix when no done frame was observed, but reports original completion
flags rather than inventing events. Explicit done and observed arguments
must agree; conflicting IDs, sequences, arguments, duplicate calls or
missing tracked final calls reject. Failed/incomplete responses and explicit
error events have distinct terminal outcomes and never synthesize a final
response. Non-function events are retained but not reconstructed.
Caller budgets bound admitted frame bytes/count, output slots, and argument
size; failure poisons the collector and no retries or execution occur.

The native Responses content-part added/done events now retain typed text,
refusal and reasoning-text variants independently of final message output
parts; unknown variant data is preserved. Refusal delta/done have distinct
wire payload keys and do not synthesize a final result. The pinned SDK
inventory records 34 additional field/variant sites in both typed-read and
typed-construct dimensions, independently compiled with exact fixture
assertions. Nested output-text annotation/logprob DTOs remain opaque and
are not included in this new typed coverage.

Responses native web_search_call now has typed status, search/open_page/
find_in_page actions, URL source metadata, and text/image results. Returned
and replayed items share a presence-aware representation: output nullable
search fields, optional image caption/thumbnail and dimensions remain
representable; opt-in validate_param_shape checks stricter Param nullability
and the required nullable image caption/thumbnail. Future tags and nested
extension values remain open. Pixel dimensions and lifecycle indices are
nonnegative exact integers. The three web search lifecycle event schemas
are independent notifications, not a collector. The independent offline
Native/WASM replay probe verifies a find-in-page descriptor and image
metadata; no search, page access, network call, tool execution or image
loading is involved. Declaration controls remain a separate unimplemented
slice; coverage claims exclude unasserted thumbnail dimensions and
individual optional query value or unasserted status literals.

WebSearch declaration controls now model separate stable and preview tool
DTOs, including both pinned versioned tags for each. Stable supports
external_web_access, domain filters, image settings, search content types,
context size and approximate user location. Preview owns only content types,
context size and location; content types are retained on wire decode but
the opt-in SDK input shape check rejects that response-only field. Stable
location's type can be omitted while preview's input shape requires it;
explicit null, zero, false, unknown enum values and extension objects are
preserved by tolerant codecs. No defaults are invented, and there is no
domain allowlist enforcement, location lookup, fetching, search or image
loading. Preview location nested controls reuse the same representation;
only independently asserted sites receive coverage claims. Offline Native/
freestanding WASM demonstrates direct stable request construction and replay.

Native Responses Code Interpreter calls now model returned/replayed item
metadata with required id/container/status, optional output-side code and
outputs, ordered log/image result variants, and open future status and
extension values. Opt-in replay Param shape validation requires code and
outputs keys but permits explicit null, unlike returned-item omission.
Three lifecycle notifications and distinct code delta/done event envelopes
retain exact indices, sequence and inert string fragments. They are not
a collector or runtime; the schema never interprets strings, loads image
URLs, accesses containers or files, performs provider calls, or executes
tools. Native and independent freestanding WASM fixtures verify replay and
fragment metadata; SDK tool declaration container settings remain separate.

Code Interpreter declarations now distinguish existing container IDs and
auto-container objects with typed file ID references, open memory limits
and caller identifiers, and disabled/allowlist network-policy metadata.
The codecs preserve absent/null and unknown values; opt-in Param shape
validation rejects null non-nullable optional file IDs and network policy.
The known domain_secrets field is intentionally only an opaque array-shaped
wire value; no credential details are interpreted or handled, and those
nested SDK sites are not claimed. The declaration is inert: no container,
file, network, caller access or execution is provisioned. Independent
offline Native/WASM verifies a stable request declaration with a disabled
policy and empty file ID list. Duplicate SDK ToolDefinition aliases remain
outside this integrated Tool/ToolParam slice.


Native Responses image-generation output/replay now exposes a typed call,
error details, moderation and SVG-usage metadata, all inert wire values.
Replay requires nullable result/code/param and rejects null nonnullable
optional details on opt-in validation; tolerant output preserves omission,
null and future enum values. Four standalone image-generation event codecs
represent the three lifecycle tags and partial-image payload metadata.
These do not implement the full stream/event union or media operations.
An independent importing example tests the portable typed construction path.
The 136 additional independently asserted SDK declaration/field/variant
sites exclude duplicate aliases, WebSocket-only and open-string size variants.


The image-generation declaration is independently typed from the result:
`ImageGenerationTool` exposes native options, mask and SVG reasoning/config
metadata. Existing known enum domains are reused and model/size stay open
strings. Request-side nullability is validated explicitly, while tolerant
output and future fields remain lossless. The portable request/response and
ContextTool union paths have an independent fixture; no image generation,
media decoding, provider calls or policy eligibility are implied. This adds
114 tested canonical SDK sites, excluding duplicate aliases and model/size
literal sets.


Responses prompt-cache request options and returned applied options now have
directional DTOs. The existing compact cache mode and narrower compact TTL
remain distinct; create/returned TTL and legacy retention are open enums.
Four diagnostic variants preserve exact cache counts, optional comparison
counts and open miss reasons; no cache prewarming, request execution, default
synthesis or policy is implied. The canonical CreateRequest template emits
infallible custom fields without an unnecessary failure effect. Native and
freestanding fixtures establish the typed contract and 57 reviewed SDK site
updates, not live cache semantics.


Native Responses output-text annotations and final token log probabilities now
have typed representations, with four annotation kinds and preserved future
opaque tags. Separate stream logprob shapes do not fabricate final byte data.
Typed standalone text delta/done/annotation-added events preserve exact fields;
assistant replay has typed output-text/refusal alternatives. Create input
item references reuse the same ContextItemReference DTO as Count/Compact;
unambiguous absent/null and explicit discriminator are preserved. Input
and output messages use open phase/status values, and the explicit
OutputMessage.to_input_message conversion retains supplied IDs, typed
annotations, refusal content, status, phase and extensions without
synthesizing omitted fields. An independent mock continuation proves the
typed operation and final usage; 21 canonical coverage positions gain
typed construction/read evidence, not actual reference resolution or
automatic history retrieval. Existing sparse tolerant decoding is
separate from opt-in strict shape validation.
No URL/file access, provider inference, full aggregate event dispatcher or
GenMsg collector completion claim. The 135 additional reviewed SDK sites
exclude duplicated annotation aliases and rely on actual native/portable tests.

The native Responses event dispatcher now composes standalone codecs for
39 of the 59 pinned stream event tags. The other 20 and future tags retain
their exact opaque wire values; known malformed shapes cannot bypass the
typed decoder. Reasoning summary-part events retain separate index and
done-only status semantics, and reasoning-text events use content indexes
rather than summary indexes. The 82 reviewed SDK site updates include a
partial aggregate declaration, not complete typed construction of every
aggregate variant. This dispatcher consumes already-framed events and does
not implement transport, collection or tool execution.

Responses now models four audio/transcript delta and done notifications and
the separate compaction-progress notification. Delta payloads remain native
wire strings, done events have no documented payload, and compaction progress
does not fabricate summary content. The native dispatcher now routes 44 of
59 pinned tags; the remaining 15 stay opaque. Twenty-nine independently
tested SDK sites were added, without implying audio decoding, provider
execution or aggregate collector support.

Native custom-tool input delta and done are separate typed notifications:
the delta retains a fragment string while done retains the final input snapshot.
Both preserve exact item and output coordinates, sequence and extension fields.
The aggregate dispatcher now routes 46 of 59 pinned tags; 13 stay opaque.
Sixteen new reviewed SDK sites have independent typed codec witnesses. This
does not execute tools, interpret their input, or extend the focused collector.

Native MCP call and list lifecycle notifications (three states each) and
arguments delta/done notifications now have independent typed codecs, with
exact coordinates, sequence and unknown extensions. The native dispatcher
routes 54 of 59 pinned tags and retains the remaining five as opaque. The
58 additional reviewed SDK sites describe inert provider wire metadata;
they do not execute MCP operations or establish a tool runtime.

The five pinned shell-output and command notification tags now have native
inert metadata DTOs, with distinct coordinates, per-channel stream fragments,
nullable obfuscation and typed outcome metadata. No command execution or
process integration is involved. The dispatcher recognizes all 59 pinned
stream tags as typed variants; future event tags still remain opaque.
Independent aggregate variant construction is verified for 24/59, not all
59. This is event dispatch coverage, not complete provider schema or
collector coverage. The 61 newly reviewed SDK sites have independent typed
codec and fixture evidence.

Custom tool workflows now have independently usable declaration and format
DTOs, call results with supplied text or existing native multipart parts,
and separate returned output item status/identity semantics. A typed
response can be replayed into a subsequent native request without manual
document-field construction. Format grammar and tool input remain inert
provider metadata; no grammar or tool execution or stored-call retrieval
is implied. The 117 newly reviewed SDK sites have native and portable
independent consumer evidence; overlapping aliases and SDK-only fields
remain excluded.

Chat stored-completion lifecycle now has typed list and message query
parameters, nullable-required metadata updates, deletion receipts and
separate completion/history page envelopes. Documented HTTP history roles
and stored multipart content are represented even where the pinned SDK uses
a narrower assistant-message inheritance; only actual inventory sites are
credited. Twenty-eight reviewed SDK sites have independent native and WASM
consumer evidence. This adds native DTOs, not HTTP operations, automatic
pagination or real endpoint requests.

Responses native compaction output, replay input and trigger input now
have distinct typed contracts. The output identifier is required while
the input identifier preserves null and omission; an output-to-input
projection preserves the encrypted payload and source extensions.
The separate compact endpoint envelope remains supported, and strict
trigger-position checking is opt-in. Independent Native/WASM consumers
verify schema conversion only; no compaction or provider invocation is
performed.

Response lifecycle status and incomplete-reason metadata now expose six
and five known values respectively via open enums. IncompleteDetails
preserves absence, explicit null and unknown nested fields. Existing
direct typed consumers use the new representation; the legacy raw
projection remains independent. These are data contracts only, without
automatic retry, steering or continuation behavior.

CreateRequest's background options and context-management fields are now
native typed controls, preserving absence, null, extensions and exact
integer threshold spelling on decoded documents. The checked-in codec is
reproducibly generated from the canonical template. These contracts do
not schedule a request, assign priority, or invoke compaction.

Conversation references are shared across Create, Count and Response
contracts through canonical ConversationInput and ConversationReference.
Create/Count retain the string-or-object distinction; Response uses the
reference object. Missing, null and reference extensions remain distinct.
The prior CountConversation and CountConversationReference source names
have been migrated rather than duplicated. No conversation retrieval or
provider operation is implied.

The shared OpenAI Metadata string map is now canonical in the provider
namespace and used by native Chat/Responses requests and responses as
well as the stored Chat operations. Its codec preserves object order,
unknown keys and missing/null/empty distinctions, rejecting non-string
known map values and duplicate keys. The earlier stored-only DTO is
intentionally replaced, not duplicated; protocol registry metadata is
unrelated and remains unchanged.

Chat request logit bias and output modalities are directly constructible
native types: an ordered signed-integer map with optional documented range
checking, and an open enum admitting current and unknown future modalities.
Missing, null and empty values remain distinct. These are wire definitions
only and do not invoke model, media or tokenizer behavior.

Responses image context options share native request and effective-result
contracts across Create/Compact and Response/CompactedResponse. The request
mode admits auto/enabled/disabled while effective results have enabled or
disabled known modes; unknown future modes and extension fields are
preserved. Existing compact-only source names have moved to the canonical
domain. This represents metadata and never reads, edits or generates media.

Responses hosted-tool accounting uses a separate native ToolUsage contract.
Image token totals, cached input detail and optional output detail, plus web
search request counts, preserve typed integer zero values, optionality and
vendor extensions. Base model Usage remains independent. No tool invocation
or billing computation is performed by these schemas.

Reported input transformations are native response metadata: known reasoning
records carry their identifier, action and five known reasons via open enums;
future records remain opaque. The ordered list preserves missing, null and
empty observations and unknown extensions. This is an inspection contract,
not an implementation of content modification or recovery.

The typed native ResponseError owns its code and message, optional
parameter/type and inert reported classification metadata; known values
are open enums. StreamErrorEvent remains a separate contract. No error
metadata triggers automatic retry, steering, continuation or policy behavior.

A complete offline example is available in
[responses-function-workflow](../../examples/responses-function-workflow):
typed requests, a declarative operation, fixed buffered and fragmented
SSE mocks, explicit deterministic result continuation, final text and usage.
The separate Vercel AI SDK reference asserts its own exact requests and
equivalent fixture outcomes rather than asserting wire-body equality.
