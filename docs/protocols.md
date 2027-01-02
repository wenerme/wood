# AI protocol foundations

Wood intentionally invests in established, externally specified contracts before implementing clients, routing or agents. API identifiers are compatible with the relevant Wode names; the implementation is Blood-native and does not depend on Wode at runtime.

## Boundaries

- `wood.api.schema` (pkg/api/schema): open API type, family and capability identifiers; endpoint metadata; immutable-by-API registry and provider endpoint bindings. It has no provider-specific dependencies. An API family is a wire convention, not a provider or model identity. A provider may support several API types. Model capabilities do not imply that any particular provider offers an endpoint. A service describes a capability contract, not a transport.
- `wood.ai` (pkg/ai): model and service metadata, narrow typed text-generation capability. No provider/client dependency.
- `wood.api.openai` (pkg/api/openai): capability-free OpenAI protocol metadata, native wire documents, typed views and codecs for Chat Completions, Responses, Embeddings and [Models](openai-models.md). No HTTP, credentials, routing, provider dispatch, network or host dependency.
- `wood.api.anthropic` and `wood.api.google`: representative native Messages and GenerateContent request/response and streaming wire views, independently reusable; see [coverage](native-anthropic-gemini.md). Gemini belongs to the Google protocol family. `wood.api.jina` has representative Rerank native schema and metadata. See [Embeddings/Rerank](embeddings-rerank.md).
- `wood.api.openai.operations`: direct typed operation bindings and response codecs over wood.req, no mandatory provider client; see [operations](openai-operations.md).
- `wood.api.wecom` and `wood.api.wecom.operations`: native WeCom token/user contracts and direct operations; optional `wood.api.wecom.client` owns token lifetime and provider error handling; see [WeCom](wecom.md). This demonstrates a non-AI external service on the same req contract.
- `wood.api.openrouter`: a distinct provider with compatible Chat and Responses endpoint bindings to existing protocol IDs, not a new alias or a new native protocol. Its [documented Responses API](https://www.openrouter.ai/docs/api_reference/responses/overview) is stateless; the metadata deliberately does not imply server-side conversation persistence, full OpenAI parity, or all OpenRouter endpoints.
- `wood.api.catalog`: explicit composition of eight native protocol definitions and five provider identities; provider modules depend only on shared `wood.api.schema` (and wire schema helpers where used), not the composition package or each other.
- `wood.json` is shared strict JSON and field access; `wood.api.wire` builds wire diagnostics and shape helpers atop it; `wood.sse` is pure byte framing. `wood.api.genmsg` owns the normalized capability schema and semantic events, with provider projections in `wood.api.genmsg.adapter.openai`, `wood.api.genmsg.adapter.anthropic`, and `wood.api.genmsg.adapter.google`, plus a pure collector in `wood.api.genmsg.collect`. See [genmsg architecture](genmsg.md).
- `apps/woody`: native I/O and explicit document selection; offline round-trip and metadata inspection.
- Later packages: broader protocol coverage, additional loss-aware IR adapters, optional value-adding clients, runtime routing and agent abstractions, in that order of dependencies. Native schemas never depend on these layers.

The actual `GenerateText` service is deliberately text-only, with an explicit ModelRef, optional usage, typed failures, needs/provide and a replaceable test layer. It is not the complete normalized message API. There is no implicit provider, global container or default transport.

## DTO expansion policy

See [Schema First](schema-first.md) for the accepted typed DTO, inventory and coverage strategy. Raw views are intentionally retained for lossless forwarding but do not satisfy typed DTO coverage. Public schema scopes expand toward documented upstream completeness.

OpenAI and Anthropic are long-term native-schema domains, not just message
providers. Expand them endpoint family by endpoint family using the official
wire reference and independent offline fixtures. Prefer one substantial DTO
per focused `.blood` file (as for Models and Count Tokens), retaining shared
validators only for established wire semantics. Separate capability-neutral
resource APIs from inference capabilities; do not create a mandatory client
wrapper or an empty package for every endpoint. The matrix below is implemented
coverage, not the list of every endpoint available from those providers.

## Coverage matrix (representative)

Registry entries are metadata, not a promise of codecs or provider support. Provider bindings are separate from protocol definitions; the OpenRouter profile presently records Chat and Responses only. Endpoint paths are version/model templates, not a URL matcher.

| API type | Requests / responses | Streaming JSON | Errors / usage | Status |
|---|---|---|---|---|
| openai-chat-completions | typed native wrappers, message/content parts, choices | chunks, deltas, tool fragments, usage-only chunk | error envelope, typed token counts | representative structure implemented |
| openai-responses | typed native wrappers, mixed input/output items, reasoning and tools | typed known event views, open unknown events | error envelope, response usage, terminal events | representative structure implemented |
| anthropic-messages | ordered role/content/blocks and tools | Messages start/delta/stop/error/open event | error envelope, partial/final usage | representative native implemented |
| anthropic-messages-count-tokens | independent count request, input estimate response | n/a | not generation usage | representative native implemented |
| openai-models | list, query, retrieve, deletion DTOs, nullable shutdown and pagination | n/a | native wire validation | representative native implemented |
| google-generative-ai | Contents/Parts, Candidates and prompt feedback | GenerateContent response chunks, blocked and usage-only | Google error envelope, usage metadata | representative native implemented |
| openai-embeddings | token/text input, output vector/base64 | n/a | usage | representative native implemented |
| jina-rerank | document/query union, result scores and vectors | n/a | usage | representative native implemented |

The implemented wire schemas are structural, forward-compatible wire schemas with selected known-field validation, not exhaustive official API request validators. Unknown extensions are intentionally not validated against speculative constraints. No live provider, tool execution, token estimation or automatic retry is implemented. Direct operation bindings and the WeCom optional stateful client use injected transport and fake credentials only. Shared SSE framing and Responses stream collection are implemented separately, not as part of native schemas. Transport termination markers such as Chat's `[DONE]` are not JSON documents. No provider-side validity is implied by a successful decode.

## Wire fidelity

The authoritative representation is `std.json.Value` (not a typed struct reserialized after discarding unknowns). Strict `std.json.Doc.parse_with` using surrogate rejection validates JSON first; parsing the original text to Value preserves number lexemes and ordered object pairs, unlike Doc-to-Value conversion in the pinned compiler. Typed getters distinguish absent, explicit null and actual values using `std.FieldPatch` (Unchanged, Clear, Set). Use `Writer.field_patch` when constructing optional fields; the default derived JSON codec alone is not sufficient for omission. Known fields queried by a validator/view reject duplicate keys; untouched unknown fields, including duplicate object members, remain in the wire DOM. Open role, content/item and event discriminators have unknown variants. Known malformed fields fail rather than masquerading as new variants.

A same-protocol semantic round trip preserves accepted JSON members, array ordering, nulls, numeric tokens and provider extensions. It does not promise original whitespace or identical string escape spellings. Counts have exact integral, nonnegative u64 semantics even for decimal/exponent notation; malformed/fractional/out-of-range values are rejected without floating-point rounding. Cached/reasoning usage is not added again to totals. Raw usage remains available. Unknown event kinds and opaque reasoning payloads are kept without pretending to interpret them.

Native-to-genmsg projections are implemented separately, with untouched source and projection notes. Text-only Chat ↔ Responses and Anthropic/Gemini → OpenAI and representative text-only OpenAI/Anthropic/Gemini → Gemini request emission is implemented with explicit loss policy and diagnostics; tool/reasoning conversion remains unsupported. See [outbound conversion](genmsg-outbound.md). Chat messages/choices and Responses items, opaque reasoning, call IDs, conversation/previous-response state, server-side tools and completion status have different semantics. The emitter returns explicit per-field loss diagnostics (path, reason and unsupported semantics) and requires a caller-selected loss policy; an unsupported conversion must fail, not fall back to another protocol. Same-wire round trips are selected explicitly by document kind.

## Reference and tests

Wode reference revision [52f5cf4](https://github.com/wenerme/wode/tree/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d): legacy `packages/wener-client/src/api/schema` (ApiType, ApiTypeDef, ApiEndpointDef), `api/generate-message` (native wire union, not IR), `api/openai-chat-completions/schema`, `api/openai-responses/schema`, `ai/router`, `packages/wener-ai/src/schema` (newer extensible registry), and `wener-common/src/ai/model/registry` (separate runtime capability vocabulary). Keep these semantic boundaries and stable identifiers; Wood's open registry uses exact names and explicit aliases with collision rejection, not the whole Wode catalog or automatic endpoint matching.

Primary wire references: [Chat create](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create.md), [Responses create](https://developers.openai.com/api/reference/resources/responses/methods/create.md), [Responses streaming](https://developers.openai.com/api/reference/resources/responses/streaming-events.md), [migration](https://developers.openai.com/api/docs/guides/migrate-to-responses.md), [compatibility](https://developers.openai.com/api/reference/overview.md), [errors](https://developers.openai.com/api/docs/guides/error-codes.md).

The original synthetic fixtures contain no production traffic, secrets or private model data. The corpus includes requests, responses, individual stream events, error bodies, null/absent/zero and unknown values, large numbers and rejection cases. Run `just contracts` for an independent Python standard-library JSON pair/number oracle against the compiled Blood CLI, including round-trip idempotence. Run `just wasm` for a WASI protocol example and the existing freestanding export. Sibling Blood tests cover the actual typed APIs.

Optional differential comparison: `just wode-reference` uses Node 24+ only in a disposable directory, fetches the immutable Wode revision, installs pinned integrity-checked Zod with scripts disabled, and checks the same manifest. It is not a normal Blood development dependency. Wode's JS JSON.parse loses duplicate pairs and numeric spelling before validation; this test compares JS semantic acceptance, not lexical fidelity.

Intentional current deviations: rejecting duplicate queried fields, rejecting lone UTF-16 surrogates, enforcing nonnegative token counts, and rejecting malformed payloads of recognized Responses delta events instead of accepting a loose fallback. All other corpus acceptance results match; this is not a proof of full schema parity. The optional differential test records these exceptions in the manifest.

Chat audio stream completion has a narrow native exception: a standalone
expiry-only audio delta can complete a choice with already observed consistent
audio ID, string data and transcript. This follows the official [streaming
reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/streaming-events)
and [Node SDK fix](https://github.com/openai/openai-node/pull/1991).
No synthetic finish reason is introduced: absent or null remains original and
an explicit projection note explains implicit completion. All raw fragments
remain available, complete audio is not decoded, and subsequent choice
payloads, duplicate terminal frames, incomplete evidence and missing DONE
remain rejected. Single-frame native codecs and collectors remain separate.
