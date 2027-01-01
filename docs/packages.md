# Package and namespace architecture

Wood's extended standard-library and application infrastructure use a semantic `wood.*` root. No miscellaneous root-level public symbols. A physical directory, workspace member, package, namespace, public contract, dependency boundary and capability grant are distinct. Prefer short qualified names (`wood.retry.Policy`, `wood.api.schema.Endpoint`); retain established protocol terminology such as `wood.api.openai.ChatRequest`.

## Actual workspace after the namespace migration

| Package | Directory | Responsibility and direct dependencies |
|---|---|---|
| wood.retry | pkg/retry | pure retry bounds, saturating delay, Policy service; none |
| wood.api.schema | pkg/api/schema | protocol Type, Family, Capability, Definition, Endpoint, Registry, Provider, ProviderEndpoint; none |
| wood.ai | pkg/ai | model/service metadata and typed GenerateText; schema |
| wood.api.wire | pkg/api/wire | strict JSON field access and shared wire errors; none |
| wood.sse | pkg/sse | bounded incremental SSE framing; none |
| wood.api.openai | pkg/api/openai | OpenAI metadata and native Chat/Responses; schema, wire |
| wood.api.anthropic, wood.api.google, wood.api.jina, wood.api.openrouter | pkg/api/<family> | concrete metadata/bindings; schema |
| wood.api.catalog | pkg/api/catalog | optional composition of metadata; schema and all five providers |
| wood.api.genmsg | pkg/api/genmsg | normalized capability schema; schema |
| wood.api.genmsg.collect | pkg/api/genmsg/collect | pure event collection; genmsg |
| wood.api.genmsg.adapter.openai | pkg/api/genmsg/adapter/openai | native-to-IR adapters; schema, wire, SSE, native OpenAI, IR; collector for tests |
| wood.cli | apps/wood | native composition root; schema, catalog, OpenAI, wire, retry |
| wood.examples.retry_wasm, wood.examples.protocol_wasm | examples/wasm, examples/protocol-wasm | explicit host/FFI boundaries around reusable portable packages |

All reusable members here declare caps: []; CLI alone declares Stdio/Env; the freestanding retry example declares its explicit FFI export and the WASI protocol example grants Stdio. Read the current verified graph with `just doctor`. Existing external wire identifiers/fixtures and executable name `wood` are unchanged.

## Compiler evidence and package granularity

Pinned Blood 0.0.30: a local workspace probe successfully checked, tested and built a root package named wood in physical pkg/core with separate source subdirectories explicitly declaring wood.retry and wood.pagination. A parent wood.api and nested wood.api.schema also registered separately under pkg/**. Local namespace != manifest name is allowed; duplicate qualified public definitions across packages are refused; private qualified cross-file access is constrained; direct access to a transitive dependency without explicit declaration is refused. Upstream fetched package ingestion requires namespace equal to its manifest name or a dotted child (compiler/ingest/bind.blood, pinned release). Thus choose independent, fetch-compatible semantic packages when practical, not arbitrary local-only package names. Automatic folder-to-namespace mapping is not a current assumption. Future aggregation may use manifest wood if independently justified and publication tested.

## Target domains (not empty packages)

Technical foundations: wood.strings/bytes/encoding/time/retry/resilience/ratelimit/pagination/schema/json/jsonschema/req; protocol family modules under wood.api; execution adapters wood.client, higher-level model services wood.ai, agents wood.agent; further rpc/events/storage/db/web/wasm/ui/desktop when actual contracts require them.

wood.fnd is reserved for business-level identity/account/organization/tenant/permission/audit/payment/billing/subscription/notification/document/approval/workflow/case/channel semantics, not shared JSON or HTTP. No business package is implemented just to match the proposed tree.

Allowed direction: portable domain primitives → no provider/runtime dependencies; native protocol schemas depend on portable primitives/schema only; capability IR independent of native protocols; adapters depend on both; clients depend on req + native schemas, runtime policies above clients, apps own composition roots. Optional catalogs are not required for a specific provider. Isolate platform FFI, IO and host APIs. Do not split solely because a JavaScript bundler would; use reproducible size/compilation evidence.
