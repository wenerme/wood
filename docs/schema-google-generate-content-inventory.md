# Gemini GenerateContent: SDK-to-wire conversion inventory

Source: Google's official [Python SDK](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e),
version **3.12.0**, immutable commit
`bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e` (2026-12-29).
The generated [fixture](../fixtures/google-schema-inventory/generate-content.json)
records exact source file SHA-256 digests (including the upstream license),
SDK declarations, converter source lines, mode-specific mappings and
explicit SDK rejection branches. This is a source inventory, **not a
completeness or implementation coverage claim**. No provider requests
or SDK execution are required.

## Reproduction

Use a local clone containing the pinned SDK commit. No Python package
installation is required (Python 3.10+ and Git).

```sh
python3 scripts/google-schema-inventory.py /path/to/python-genai --verify
python3 scripts/test-google-schema-inventory.py
```

Regenerating without `--verify` writes the deterministic fixture.
The extractor reads Git blobs, never working-tree files. It rejects a
mutable revision, unreviewed pin, unsupported converter patterns or
mismatched source/destination branches instead of guessing. To upgrade,
review the selected converter functions and SDK-only classifications,
change the pin, regenerate and review the diff. The existing
`schema-inventory.py` and its coverage ledger are intentionally separate:
Google's monolithic SDK declaration module and explicit wire converter
functions are not the same evidence model as the other SDK profiles.

## Evidence / scope

13 selected SDK declarations, 19 converter functions and 4 SDK operation
sites (sync/async unary and SSE). Operation templates in the SDK are
`POST {model}:generateContent` and
`POST {model}:streamGenerateContent?alt=sse`; the SDK resolves the
model resource path and transport base separately. These are not four
distinct HTTP endpoints and the SDK-only `config` parameter is not a
wire property. No host or API-version assumption is made here.

| Selected surface | SDK fields | Gemini Developer API (mldev) | Vertex / agent-platform mode |
|---|---:|---|---|
| GenerateContent parameters | 3 | 2 request entries, 1 model path parameter | Same |
| GenerateContentConfig | 40 | 31 mapped (21 generationConfig, 10 root), 5 rejected, 4 SDK-only | 33 mapped (23 generationConfig, 10 root), 3 rejected, 4 SDK-only |
| Content | 2 | 2 mapped | 2 mapped |
| Part | 21 | 21 mapped | 20 mapped, 1 rejected |
| GenerateContentResponse | 10 | 6 response body fields, 3 SDK-only, 1 not mapped | 6 response body fields, 3 SDK-only, 1 not mapped |
| Candidate | 12 | 12 explicit response mappings | Pass-through, individual fields not inventoried as Vertex response mappings |
| FunctionCall | 5 | 3 mapped, 2 rejected | Nested pass-through; not independently mapped by this slice |
| ToolCall | 4 | Nested pass-through; not independently mapped by this slice | 3 mapped, 1 rejected |
| ToolResponse | 3 | Nested pass-through; not independently mapped by this slice | 3 mapped |
| Tool | 13 | 9 mapped, 4 explicitly rejected | 12 mapped, 1 explicitly rejected |
| ToolConfig | 3 | 3 mapped | 3 mapped |
| FunctionCallingConfig | 3 | 2 mapped, 1 explicitly rejected | Nested pass-through; no per-member Vertex converter |
| FunctionDeclaration | 7 | Selected SDK declaration; functionDeclarations items pass through | Same |

Counts concern separate SDK declaration/branch sites, not distinct native
field names across all surfaces. A converter mapping is not a guarantee
that a particular server, model, feature or API version accepts the
field. For example, an SDK declaration may describe a field as unavailable
even when a converter branch reads it. Preserve both facts rather than
infer compatibility from the mapping.

### Request placement and mode differences

The SDK accepts `GenerateContentConfig` convenience fields; its
converter explicitly sends some to root and some inside
`generationConfig`. The inventory records complete body paths for
those fields, separate from the model URL parameter.

- Root examples: `systemInstruction`, `tools`, `toolConfig`,
  `safetySettings`, `cachedContent`, `serviceTier`, `continuationToken`.
- Nested examples: `generationConfig.topP`, `generationConfig.responseJsonSchema`,
  `generationConfig.thinkingConfig`.
- SDK names do not reliably predict wire names:
  Vertex `model_selection_config` maps to `generationConfig.modelConfig`,
  and `generation_output_config` to root `outputConfig`; mldev rejects
  both in this pin.
- mldev rejects routing/model-selection/audio-timestamp/model-armor/
  generation-output config; Vertex rejects enhanced civic answers,
  store and cache-control config.
- `http_options` and `should_return_http_response` are SDK transport
  settings. `automatic_function_calling` and `automatic_continuation`
  are SDK orchestration settings, not native request fields. Their wire
  operation inputs and continuation token remain independently meaningful.

The SDK's explicit non-None guards are not a statement about the native
protocol's omitted versus null semantics. Preserve native presence and
unknown fields at Wood's wire boundary rather than reproducing the SDK's
convenience-model coercions.

### Native tool declaration and config boundaries

The explicit tool converters map functionDeclarations and other tool names
and delegate selected nested payloads; they do not independently map each
FunctionDeclaration member. The generated evidence now includes the
FunctionDeclaration declaration and both proven passthrough sites, without
inventing native field mappings. The typed DTO uses native camelCase names
from the SDK common alias convention and the actual documented function
declaration semantics. The SDK convenience model's name can be omitted but
the field is documented required, so the native typed DTO requires it.
`parameters`/`parametersJsonSchema` and `response`/`responseJsonSchema`
are separate DOM-backed schema formats; an optional shape check rejects
both supplied forms, without converting dialects or validating instances.
Function behavior is retained as an open string enum; the SDK documents it
for BidiGenerateContent only.

The Mldev Tool converter rejects retrieval, enterpriseWebSearch,
parallelAiSearch and exaAiSearch. Vertex rejects fileSearch; both map
mcpServers even though the SDK describes it as unsupported on Gemini
platform. Mldev FunctionCallingConfig rejects streamFunctionCallArguments;
Vertex passes that nested config through. These are exact SDK branch
facts, not model capability guarantees. SDK t_tools can combine function
declarations across tools; the native typed codecs do not merge or reorder
tool objects. SDK callable/session inputs and automatic function calling
are not native request fields and are not implemented or executed.

The typed Tool and ToolConfig now cover all observed field names with
typed function declarations, function calling modes/allowed names, and
server-side tool invocation flag. Other tool and retrieval payloads are
named DOM with outer shape checks, not recursively typed. The independent
offline fixtures construct a function declaration request, decode a
model FunctionCall, retain its ID and opaque thought signature, and build
a subsequent request with the matching FunctionResponse and original
turns. No network calls or tool invocation occur.

### Part / response boundaries

The 21 Part declaration sites include text, file/inline media, function
call/response, thought and opaque thought signature, server tool
call/response, and multiple metadata fields. These fields are not
21 mutually exclusive content variants: metadata can accompany another
part. Vertex explicitly rejects `part_metadata`; mldev maps
`partMetadata`. mldev delegates `functionCall` to a converter that
rejects `partial_args` and `will_continue`, while Vertex's Part converter
passes its function call through. Vertex delegates server-tool fields
to its own converters, including enum validation. Do not flatten these
mode differences or infer nested field names from a naming convention.

For GenerateContentResponse, `candidates`, `modelVersion`,
`promptFeedback`, `responseId`, and `usageMetadata` are mapped in both
modes. mldev additionally maps `modelStatus`; Vertex additionally maps
`createTime`. The SDK's `sdk_http_response`, `parsed`, and
`automatic_function_calling_history` are not native response body
contracts. Although both converters read an `sdkHttpResponse` key,
the SDK operation itself populates transport metadata from HTTP response
headers (or returns the raw response when selected). The fixture
classifies it as SDK-only while keeping its observed mapping as evidence.

Nested Vertex candidates are passed through, whereas mldev has an
explicit Candidate conversion. The SDK's common Pydantic alias generator
can accept camelCase names, but this alone does not establish the complete
native wire schema for passed-through objects.

## Remaining work

This slice does not recursively expand every delegated converter or
passthrough object's nested schema, infer field requiredness from Python
defaults, enumerate all enum/union variants, inventory all Google API
operations, or establish Native/WASM DTO or codec behavior. Usage detail
schemas, full tool declarations, generated output, moderation/safety,
continuation lifecycle, model operation bindings, and explicit REST
reference comparison remain separate work. Add reviewed Wood coverage
only after actual DTO construction, unknown-preserving codecs, fixtures
and compiler validation.


The first portable public request DTOs are in
`pkg/api/google/generate_content/`. The nine source files implement seven
public DTOs plus shared wire helpers and golden tests. The 14 observed union
request body fields and 21 Part converter fields are named; nested Blob,
FileData, FunctionCall and FunctionResponse are typed, while named DOM-backed
fields remain explicit gaps. The actual external consumer is compiled under
`examples/schema-typed-wasm`. No SDK host client integration or actual API
request is required.

The Mldev final response slice adds typed Response, Candidate, UsageMetadata,
ModalityTokenCount and PromptFeedback. Counts and numeric confidence retain
exact wire values, absent/null/zero values and unknown extensions. TokenCount/modelStatus and other
complex paths remain named or unknown DOM, not full typed coverage. The
external consumer fixture tests independently authored Mldev wire shape.
No Vertex parity or provider admission/actual model request is implied.

GenerationConfig now owns the native mapped configuration names, with a
separate opt-in validation of Mldev versus Vertex converter-only field
restrictions. Sampling and penalty number lexemes remain exact; explicit
nullable/zero/false values are preserved. Complex schema, routing and
related named DOM fields remain partial. The legacy wrapper's stricter
integer topK admission is unchanged when callers explicitly choose it.

The Mldev response now models the shared seven-field SDK SafetyRating, with
`category`, `probability` and `blocked` documented by Gemini REST and four
additional SDK/Vertex-observed members preserved without inferring Mldev
admission rules. Candidate and PromptFeedback reuse the typed rating.
CitationMetadata uses native `citationSources` with four Gemini REST
fields, including byte (not Unicode character) indices. SDK-normalized
`citations` and Vertex-only title and publication date remain opaque
extensions without an alias rewrite. Source: SDK pin bbd1aae3 (3.12.0)
`types.py::SafetyRating/Citation/CitationMetadata` and
`models.py::_CitationMetadata_from_mldev`, [Gemini REST](https://aistudio.google.com/api-reference/generate-content#Resource:CitationMetadata).
These are scoped typed response contracts, not all-Google or Vertex parity.

Native Mldev URL context metadata uses an ordered list of typed UrlMetadata
observations, with exact retrievedUrl text and open retrieval status. Five
pinned SDK/REST status strings are named; future spellings are retained
without inferring availability or behavior. The modelled wire data is a
response observation, not a URL access or retrieval capability. Null, absent,
empty lists and unknown nested fields are preserved.

Native Mldev grounding now models metadata, web/image chunks, support records
and segments. Ordered indices remain stream-wide observations, not validated
against the current chunk array; confidence scores retain exact JSON number
lexemes. Known chunk members may coexist during tolerant reading, with opt-in
strict known-variant checking. Segment indices refer to bytes within a Part.
Maps and retrieved-context internals remain named DOM; future fields stay in extensions. This covers the documented
shape of these selected response objects, not their complete recursive
inventory, Vertex compatibility, retrieval execution or stream collection.

Native Mldev log probability observations model the seven fields of the
pinned SDK's LogprobsResult, TopCandidates and token candidate types. Native
Google API proto (blob 6c3ff50b92d32f5c3d3eeef73a736761d5fa1990,
google/ai/generativelanguage/v1beta/generative_service.proto) declares token
IDs signed int32; the DTO bounds an i64 to this wire range. Exact JSON number
lexemes, partial independently ordered choice lists, null and absent values
and future nested members are preserved. REST/proto list logProbabilitySum
while the SDK pin marks it unsupported for Gemini; decode preserves this
field without asserting live availability or computing a sum.

Grounding SearchEntryPoint and RetrievalMetadata now expose typed display
HTML, opaque base64 SDK blob, and exact retrieval score number lexemes.
Pinned Python GenAI types.py (bbd1aae3) and Google REST/protobuf blob
6c3ff50b92d32f5c3d3eeef73a736761d5fa1990 identify those wire fields.
Rendered content is not evaluated, links are not fetched, base64 is not
decoded and scores are not recomputed or clamped. Unknown nested fields
and null/absent/explicit-empty data remain preserved.

The native Mldev FileSearch declaration now types store names, topK and
metadataFilter, preserving absent/null/empty and extensions. The pinned
Python SDK types.py FileSearch and _Tool_to_mldev converter and Gemini REST
list those fields; _Tool_to_vertex explicitly rejects fileSearch. The
optional required-field presence check does not infer a minimum count,
resource existence, filter syntax, model availability or credentials.
This is a declarative codec, not retrieval or evaluation of the filter.

GoogleSearch declares typed SearchTypes (distinct empty web/image markers),
SearchTimeRange (opaque timestamp pair) and open blockingConfidence and
excludeDomains. Pinned SDK converter rejects non-null blockingConfidence
and excludeDomains in Mldev but maps searchTypes/timeRangeFilter.
REST documents the two search markers and paired timestamps; the inspected
content.proto blob 1e37f868c5b66594ec120f46409cb843b8cbf616 contains only
the earlier interval member. Preserve these source differences without
inferring model eligibility or full Vertex parity. Pair presence is a
separate opt-in structural check, not timestamp parsing or a search action.

GoogleSearchRetrieval remains distinct from GoogleSearch. Its dynamic
retrieval config has open MODE_UNSPECIFIED/MODE_DYNAMIC and exact JSON
threshold numbers. Pinned SDK bbd1aae3 maps it through both tool converters;
REST and content.proto blob 1e37f868c5b66594ec120f46409cb843b8cbf616 list
the nested mode and threshold. No local default threshold, tool invocation
or model availability is inferred.

ToolConfig now types RetrievalConfig (latLng, languageCode) and LatLng
(latitude, longitude), four nested wire fields from the pinned SDK
bbd1aae3 types.py and native Mldev content.proto blob
1e37f868c5b66594ec120f46409cb843b8cbf616. Both pinned SDK ToolConfig
converters pass through the object. Coordinates use exact JSON number
lexemes, with nullable/missing distinctions and unknown extensions;
languageCode is an opaque caller-supplied BCP-47 string. Location
acquisition, normalization, geospatial range validation, retrieval,
and provider eligibility are outside this declaration-only contract.

The SDK-observed Vertex Retrieval declaration now types disableAttribution
(deprecated upstream), VertexAISearch and its repeated DataStoreSpec
objects. The pinned SDK bbd1aae3 types.py declarations and
_Tool_to_vertex converter agree with the stable Vertex tool.proto
blob 223f5d840cd53cb69e464b5fa0c72b71ca66dcd1 for these fields.
The SDK additionally exposes externalApi, absent from that stable v1
proto; externalApi and vertexRagStore remain named DOM, not recursive
typed coverage. maxResults uses the native signed int32 range, not a
locally inferred default or live service bound. Datastore/engine
selection and resource/filter strings are preserved without evaluation.
The existing Mldev explicit rejection of non-null retrieval is unchanged.

Pinned Blood 0.0.30 source loading note: full native check/test accepts
separate VertexAISearchDataStoreSpec and VertexAISearch files, but the
freestanding exporting build rejected the nested type as an unbound name.
Co-locating the two closely related public DTOs in vertex_ai_search.blood
resolved that observed loader failure without changing namespace or API.

GenerationConfig now has a native ThinkingConfig DTO (includeThoughts,
thinkingBudget, thinkingLevel), open to future enum spellings. SDK pin
bbd1aae3 types.py::ThinkingConfig/ThinkingLevel and both GenerateContentConfig
converters (1399,1615) establish the shared mapping. The earlier Mldev
generative_service.proto blob 6c3ff50b92d32f5c3d3eeef73a736761d5fa1990
declares signed int32 thinkingBudget; the [Gemini REST reference](https://aistudio.google.com/api-reference/generate-content)
also lists all six SDK enum values including XHIGH. The structural codec
preserves null/absent, false, explicit 0 and SDK-documented -1, without
SDK case coercion, inferring a default, attempting reasoning, or claiming
a model accepts a particular combination of controls.

Vertex generationConfig.routingConfig now has typed RoutingConfig,
AutoRoutingMode and ManualRoutingMode, with an open modelRoutingPreference
and an opaque modelName identifier. Pinned SDK bbd1aae3 types.py
GenerationConfigRoutingConfig declarations agree with native Vertex
content.proto blob 8896ce3e1fad4e0599f05ba5e7db1403dc8f1406. The
pinned SDK Mldev converter rejects non-null routing_config at line 1321;
Vertex maps it through at line 1541. The native proto models its two mode
members as a oneof; tolerant decoding retains both, and the explicit
validate_choice checks at most one known concrete mode without changing
existing mode validation. No model lookup, route selection, execution,
default preference or provider model admission is inferred.

Structured output authoring reuses wood.jsonschema.Schema without introducing
a second representation of the JSON Schema dialect. SDK bbd1aae3
GenerateContentConfig.response_json_schema is Any; both converters
(lines 1314,1534) delegate to t_json_schema, an identity function in
_transformers.py line 1460. Native Vertex v1 content.proto blob
8896ce3e1fad4e0599f05ba5e7db1403dc8f1406 declares protobuf Value and separates
responseSchema (Google OpenAPI subset). Therefore the native wire Value
remains authoritative. with_response_json_schema moves a Wood-authored
schema DOM directly into that field; typed_response_json_schema explicitly
projects the object/boolean representation or reports its structural error.
Unknown keywords, provider propertyOrdering and exact numeric lexemes survive.
Non-schema values or duplicate nested keys that the strict representation
cannot admit still pass through the tolerant native codec rather than being
rewritten. validate_output_schema_choice optionally checks the documented
schema alternatives and application/json MIME pairing; it does not change
or infer settings, validate provider-specific keyword support, or execute a
request. The independent consumer requires only capability-free Wood
packages. This is reusable JSON Schema authoring/projection, not a claim of
complete typed coverage of the distinct native OpenAPI Schema dialect.
