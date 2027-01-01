# Schema First

Wood is intended to be a long-lived Blood-native protocol and application ecosystem. Comprehensive reusable schemas are a primary deliverable independent of clients, adapters or application demand. Build schemas comprehensively, operations progressively, clients only for real additional value, and higher-level abstractions on well-defined contracts. The existing raw DOM views remain useful for lossless forwarding, but are not substitutes for publicly constructible typed DTOs.

## Architecture and code ownership

| Layer | Responsibility |
|---|---|
| L0 | `wood.json`, `wood.jsonschema`, `wood.sse`, `wood.req`, portable technical primitives |
| L1 | `wood.api.schema`, `wire`, provider-native request/response/event/tool DTOs, metadata |
| L2 | Declarative endpoint/request/response/stream bindings; no mandatory client |
| L3 | Optional credential/configuration/stateful/ergonomic clients |
| L4 | Service contracts, normalized GenMsg/IR, adapters and capability/model abstractions |
| L5 | Router, agents, CLI, servers, desktop/browser application composition |

Native schemas do not import clients, transports, normalized AI schemas, runtime implementations or applications. Capability-free reusable schema code is independently usable Native/WASM; service implementations and host effects are kept apart. Internal application experimentation can use `internal/common`; mature technical contracts go into `wood.*`. Business-level `wood.fnd` remains separate.

The target is cohesive provider packages with semantic child namespaces (`wood.api.openai.chat.Request`, `wood.api.openai.responses.CreateRequest`, `wood.api.anthropic.messages.Request`), not a separate Blood package for every type. Endpoint subdirectories contain one major public DTO per snake_case file by default; group small closely related private helpers/variants, split large families deliberately and measure actual compiler behavior. Preserve existing public raw wrappers during migration. Use explicit dependency/capability graph; no empty directories to represent future aspirations.

## Codec decision

See [ADR 0011](../.agents/adr/0011-schema-first-public-dtos.md). Typed modeled fields are the sole mutable authority. A reusable object-local `Extensions` bag retains only unknown fields; explicit encode/decode uses native std.Json types and FieldPatch. Known fields with no nested typed model yet are named DOM patches (structural support, not complete typed coverage); opaque variants remain distinct and cannot masquerade as modeled variants. For closed simple types use standard derives where faithful, not an invented serialization framework.

Known duplicate keys reject. Unknown duplicate pairs/ordering and exact numeric lexemes remain preserved; extension/reserved collisions are errors even if known field omitted. New typed encode canonicalizes modeled values and ordering. No byte-for-byte guarantee; previous raw wrappers remain for raw semantic fidelity. Missing/null/present, false/zero/empty values are tested separately. Input and output schemas differ; partial streamed events are not final responses. Model/provider enum evolution stays open. Structural decoding and optional strict provider admission have separate responsibilities; no claims around every provider-side restriction.

## Authoritative inventory and verification

The currently pinned [OpenAI Python SDK](https://github.com/openai/openai-python/tree/3b72e6a13e23e746405fd3fe0b30746cda2c5532) and [Anthropic Python SDK](https://github.com/anthropics/anthropic-sdk-python/tree/d95e7cfb36b3e0096bb969283ec6e069e849c8b1), their official API references (see per-provider audit), and [Wode](https://github.com/wenerme/wode/tree/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d) are reviewed sources. In that Wode revision, native schema code is actually under `packages/wener-client/src/api`, with endpoint-family folders (including Chat, Responses, Anthropic Messages, Gemini, audio, files, models, batches and more), independent `schema/` metadata and generate-message adapters. `packages/wener-common/src/api` is not present at that pin. Learn the organization and established semantics, not Zod/TypeScript implementation details.

Machine facts in [fixtures/schema-inventory](../fixtures/schema-inventory/README.md) contain immutable Git revisions, source and license hashes, scoped AST declaration/field/variant sites, independent endpoint inventory and reviewed coverage ledger. These SDK closure counts include overlapping declarations and aliases; they are not unique wire fields or coverage percentages. Inventory means discovered, not implemented; a public typed field, codec, validation, fixture, event, operation and client each require separate review. Known-but-raw or DOM-only access does not count as fully typed. `just schema-inventory` verifies inventory/ledger structure and evidence path; actual behavior requires compiler, fixtures and CI. Optional development-time source regeneration is standard-library Python, not consumer/runtime dependency. Sources should be updated with immutable revisions and explicit review of differences, preserving licensing and provenance.

## S0–S4, parallel with woctl/Service/WASM

- **S0**: accepted architecture, compiler probes, initial scoped OpenAI Chat/Responses and stable Anthropic Messages inventories; broad SDK closure is not exhaustive and beta inventory remains separate. Validate provider package and semantic namespace behavior. Record endpoint additions/deprecations/stable/beta distinctions.
- **S1**: initial public Chat, Responses and Messages request/response DTOs, directly constructed and modified in a separate importing package. First typed content/tool calls and usage, absent/null and extensions, Native/WASM. Current gaps: all nested variants, more true tools and multimodal contracts, chunk/stream DTOs and strict directional validation; S1 is **in progress**, not complete merely because prototypes build. See [current coverage](coverage/README.md).
- **S2/P0**: OpenAI Chat and Responses all documented fields, multimodal content, tools/call/result/server tools, structured output/reasoning, usage/error/lifecycle/stream/WS, continuation/state, input items, retrieval/cancel/delete, compaction, token count. Anthropic Messages all content, tool and server contracts, thinking/signatures/redacted, caching/citations/documents/images, counts, stream events and relevant beta. Introduce independent directional unions and stream deltas. Complete public DTOs and representative independent fixture families, not lowest-common-denominator conversion.
- **S3/P1**: OpenAI Models, Embeddings, Files/Uploads, Batches, Conversations, Audio/Images/Videos, Realtime, Vector Stores, Containers; Anthropic Models/Batches/Files/Skills/beta; Google GenerateContent, Interactions, Live, embeddings/models/files and multimodal/tool schemas. Inventory actual current endpoints; don't claim full coverage for the starter families already present.
- **Remaining P2**: admin/organizations, fine-tuning, evals, moderation, webhooks, public endpoint inventory and extensions. Stable, legacy, deprecated, beta and experimental contracts tracked separately.
- **S4**: reproducible development-time extraction/generation where justified, coverage checks, upstream diff and revision monitoring, native/WASM/compile memory and cold/warm/incremental measurements. Avoid general IDL tool unless reuse evidence proves it. Measured package granularity, not npm assumptions. Compare minimal, single DTO, operation, multiple provider, full registry, raw/typed decode and unknown-data cost before setting budgets.

Continue existing woctl, Service and WASM in parallel, use schema-first internal service contracts, maintain real native/browser gates and no generic runtime IoC. Never block independent progress on completeness of a different protocol.
