# Package and namespace architecture

Wood's extended standard-library and application infrastructure use a semantic `wood.*` root. No miscellaneous root-level public symbols. A physical directory, workspace member, package, namespace, public contract, dependency boundary and capability grant are distinct. Prefer short qualified names (`wood.retry.Policy`, `wood.api.schema.Endpoint`); retain established protocol terminology such as `wood.api.openai.ChatRequest`.

## Actual workspace after the namespace migration

| Package | Directory | Responsibility and direct dependencies |
|---|---|---|
| wood.wkt | pkg/wkt | owned expiring values, explicit pure time domains; none |
| wood.auth | pkg/auth | redacted open textual credential values; none |
| wood.retry | pkg/retry | pure retry bounds, saturating delay, Policy service; none |
| wood.api.schema | pkg/api/schema | protocol Type, Family, Capability, Definition, Endpoint, Registry, Provider, ProviderEndpoint; none |
| wood.ai | pkg/ai | model/service metadata and typed GenerateText; schema |
| wood.json | pkg/json | strict Unicode JSON, field presence/edits and exact integral views; none |
| wood.req | pkg/req | portable request declarations, deterministic resolution and explicit replaceable transport/stream sink; json |
| wood.req.http | pkg/req/http | optional host HTTP buffered/incremental adapter; req, official http |
| wood.jsonschema | pkg/jsonschema | schema representation/builders + std derivation bridge; json |
| wood.api.wire | pkg/api/wire | protocol shape helpers and wire diagnostics; json |
| wood.sse | pkg/sse | bounded incremental SSE framing; none |
| wood.api.openai | pkg/api/openai | OpenAI metadata and native Chat/Responses/Embeddings; schema, wire, json; jsonschema (typed function parameters) |
| wood.api.anthropic, wood.api.google | pkg/api/<family> | native Messages/GenerateContent views and metadata; schema, wire |
| wood.api.google.operations | pkg/api/google/operations | declarative GenerateContent, Interactions and base Models List/Get; native Google, req |
| wood.api.jina | pkg/api/jina | Rerank native views and metadata; schema, wire |
| wood.api.openrouter | pkg/api/openrouter | provider bindings; schema |
| wood.api.openai.client | pkg/api/openai/client | optional endpoint-bound auth/direct request; req, auth |
| wood.api.openai.operations | pkg/api/openai/operations | direct request/response operation bindings; req, wire, OpenAI |
| wood.api.grafana.dashboard | pkg/api/grafana/dashboard | pure native dashboard representation evidence and explicit read selection; wire |
| wood.api.wecom | pkg/api/wecom | native token/user schema and signed business errors; wire |
| wood.api.wecom.operations | pkg/api/wecom/operations | direct GetToken/GetUser operations; req, wire, WeCom |
| wood.api.wecom.client | pkg/api/wecom/client | optional static cached or externally managed credentials and provider handling; req, wire, WeCom, operations, wkt |
| wood.api.catalog | pkg/api/catalog | optional composition of metadata; schema and all five providers |
| wood.api.genmsg | pkg/api/genmsg | normalized capability schema; schema |
| wood.api.genmsg.collect | pkg/api/genmsg/collect | pure event collection; genmsg |
| wood.api.genmsg.adapter.openai | pkg/api/genmsg/adapter/openai | native-to-IR adapters, Chat incremental reader, collector and outbound text emission; req, schema, wire, SSE, native OpenAI, IR; collector, Anthropic and Gemini projection for tests |
| wood.api.genmsg.adapter.anthropic, wood.api.genmsg.adapter.google | pkg/api/genmsg/adapter/<family> | native-to-IR projections; native family, wire, genmsg |
| common | internal/common | internal shared protocol smoke, no public contract; schema, catalog, native OpenAI, wire, genmsg, SSE, adapter and collector |
| wood.peg | pkg/peg | typed grammar AST, bootstrap syntax parser and inspection; none |
| wood.lang.search | pkg/lang/search | typed Wode Search syntax, private generated Main parser; none |
| wood.query.expr | pkg/query/expr | portable typed expression and truth contracts; none |
| wood.query.eval | pkg/query/eval | compiled typed expression evaluation; query.expr, json |
| wood.query.doc | pkg/query/doc | direct structured document query lowering; query.expr, query.eval, json |
| wood.cli.parse | pkg/cli/parse | explicit invocation environment over standard CLI parser; none |
| wood.cli.io | pkg/cli/io | bounded binary stream contract and scoped capture; none |
| wood.config | pkg/config | profile precedence and replaceable Store; none |
| wood.service | pkg/service | typed operation, schema, catalog and dynamic Runtime; json, jsonschema |
| wood.service.remote | pkg/service/remote | Wode schema/call declaration and injectable transport/projection; service, req, wire, jsonschema |
| common.woctl | internal/common/woctl | shared typed command flow and local retry service composition; cli.parse/io, config, service, json, jsonschema, retry |
| wood.app.woctl | apps/woctl | native Stdio/Env/Fs/network composition root; common.woctl, cli.io, config, service, req.http, remote, official http/tls |
| wood.examples.config_wasm, wood.examples.woctl_browser | examples/config-wasm, examples/woctl-browser | freestanding buffered/streaming CLI host validation; config, common.woctl/io/service/json |
| wood.app.woody | apps/woody | native composition root; common, schema, catalog, OpenAI, wire, retry |
| wood.examples.retry_wasm, wood.examples.protocol_wasm, wood.examples.jsonschema_wasm, wood.examples.req_wasm, wood.examples.protocol_families_wasm, wood.examples.wecom_wasm | examples/* | explicit host/FFI boundaries around reusable portable packages; protocol example consumes internal common |

All portable reusable members here declare caps: []; optional host adapter wood.req.http and native woctl have explicit official HTTP capability ceilings. Native Woody declares Stdio/Env/Fs and explicit process capabilities; woctl additionally declares Fs and the explicit native HTTP capabilities; the freestanding retry example declares its explicit FFI export and the WASI protocol example grants Stdio. Read the current verified graph with `just doctor`. Existing external wire identifiers/fixtures are preserved; the developer executable is `woody`.

## Compiler evidence and package granularity

Pinned Blood 0.0.30: a local workspace probe successfully checked, tested and built a root package named wood in physical pkg/core with separate source subdirectories explicitly declaring wood.retry and wood.pagination. A parent wood.api and nested wood.api.schema also registered separately under pkg/**. Local namespace != manifest name is allowed; duplicate qualified public definitions across packages are refused; private qualified cross-file access is constrained; direct access to a transitive dependency without explicit declaration is refused. Upstream fetched package ingestion requires namespace equal to its manifest name or a dotted child (compiler/ingest/bind.blood, pinned release). Thus choose independent, fetch-compatible semantic packages when practical, not arbitrary local-only package names. Automatic folder-to-namespace mapping is not a current assumption. Future aggregation may use manifest wood if independently justified and publication tested.

## Repository-internal Common

Wode revision 52f5cf44: packages/common is a repository-shared dependency on @wener/client, @wener/common, @wener/utils; it contains experiments and app-specific integrations. It is not actually marked private in its manifest. Wener-utils is low-level utilities, Wener-client depends on utils and owns API/provider clients, Wener-common builds higher-level foundation/server/ORM/service contracts atop them. Wood preserves the development pattern with actual native privacy.

Use paths internal/common, namespaces common and common.* for shared app work and experiments. Native Blood finds it via internal/** and enforces repository/directory visibility (actual local same-workspace application compiled; sibling outside a nested internal owner was rejected; synthetic external locked Git dependency targeting internal/common was rejected before fetching). Public pkg packages use wood.* and never depend on repository-root internal packages, even indirectly or for tests: the native pkg graph CI check enforces the stronger direction not enforced inside one repository. Internal Common may consume public libraries; changes can be coordinated across apps. Existing internal common.protocol_demo is shared CLI/WASI smoke code. No rule requires extraction of every useful experiment; extract when real reuse requires stable independently testable contracts. Established external protocol contracts may enter public libraries directly.

## Target domains (not empty packages)

Technical foundations: wood.strings/bytes/encoding/time/retry/resilience/ratelimit/pagination/schema/json/jsonschema/req; protocol family modules under wood.api; optional provider clients under wood.api.<provider>.client, higher-level model services wood.ai, agents wood.agent; further rpc/events/storage/db/web/wasm/ui/desktop when actual contracts require them.

wood.fnd is reserved for business-level identity/account/organization/tenant/permission/audit/payment/billing/subscription/notification/document/approval/workflow/case/channel semantics, not shared JSON or HTTP. No business package is implemented just to match the proposed tree.

Allowed direction: portable domain primitives → no provider/runtime dependencies; native protocol schemas depend on portable primitives/schema only; capability IR independent of native protocols; adapters depend on both; clients depend on req + native schemas, runtime policies above clients, apps own composition roots. Optional catalogs are not required for a specific provider. The optional wood.api.wecom.client package keeps its provider-native schema independently usable. Direct operation definitions and codecs should work without a dedicated provider client; create client wrappers only for real ergonomic/stateful value. Isolate platform FFI, IO and host APIs. Do not split solely because a JavaScript bundler would; use reproducible size/compilation evidence.
