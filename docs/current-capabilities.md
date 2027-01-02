# Current capabilities and limits

This is a usage-oriented guide, not a history of implementation milestones.
Feature-specific matrices and exact upstream/benchmark receipts remain in
the linked guides. A capability is considered complete only for its stated
scope; raw passthrough, an isolated smoke probe or an endpoint declaration
does not establish application-level completeness.

## Woody and public query libraries

- `woody peg ast/check/fmt/generate`: bounded grammar inspection, a typed
  arena AST, semantic checking/formatting and standalone Blood generation.
  Versioned bindings admit explicitly reviewed, bounded semantic subsets,
  including opt-in static start specialization and checked dynamic counts/
  predicates. Opaque code is not executed during grammar inspection. Full
  Peggy JavaScript semantics, broad optimization and self-hosting remain work.
- `wood.lang.miniquery` exposes the generated typed syntax AST,
  format/lowering and shared value evaluation. Woody provides
  `lang miniquery parse`, `fmt --frontend generated` (including explicit `--stdin`), and
  `eval --frontend generated --mode scalar|predicate`. The legacy
  handwritten frontend remains the default for fmt/eval; generated
  admission and diagnostic limits are explicit, with no silent fallback.
  The pinned Wode CLI oracle is `just miniquery-cli-reference WODE_PATH`.
- `wood.lang.search` has independent comparison normalization and an opt-in
  bounded AST optimizer. `wood.query.doc` lowers structured query data
  directly to `wood.query.expr`; `wood.query.eval` compiles reusable
  predicates and value programs. `woody query doc filter --query query.json
  --input -` compiles once and writes matching raw JSONL records before EOF.
- Public SQL lexical packages expose verified SQLite and PostgreSQL
  components (names, numbers, strings, paths, operator/type/scalar subsets).
  SQLite additionally has generated typed transaction-control statements (BEGIN, COMMIT/END, ROLLBACK, SAVEPOINT, RELEASE), the pinned Wode write-PRAGMA subset, DROP, six non-ADD ALTER TABLE actions, the foreign-key REFERENCES clause, a bounded column-definition subset, and non-expression CREATE TABLE definitions, with canonical formatting and exact Wode/Peggy reference. These do not constitute full SQL statement parsers or execution.
- `woody workspace list` and `woody workspace inspect` present native
  Blood package metadata; `woody workspace affected --path ...` computes a
  conservative reverse dependency closure from explicit changed paths.
  `woody verify plan --path ...` maps that impact to registered WASM
  targets; it is advisory and does not replace full CI.
  `woody run` resolves explicitly selected public
  pure-library dependencies and their runtime/test closure using this metadata,
  stages a temporary offline workspace and preserves the original checkout.
  It denies unsupported host/FFI/external dependencies; it is not an OS
  sandbox and must not execute untrusted scripts.

See [Woody](woody.md), [MiniQuery](miniquery.md), and [Grammar First](grammar-first.md).

## API schemas and operations

Native OpenAI Chat and Responses, Anthropic Messages and Google native
protocols include typed DTOs, presence-aware fields, unknown extension
preservation, independently tested wire semantics and separate declarative
operation bindings. Google Interactions has typed model/agent/resource
contracts, GenerationConfig and native response-format unions, plus pure
operation bindings and bounded incremental SSE framing. Embedding, rerank
and further API families are progressively covered. Google base Models List/Get now has all 13 documented fields and explicit caller-owned cursor handling; no automatic paging or Vertex/tuned-model support. Anthropic MessageStreamReader admits incremental bounded native SSE independent of collection and validates named events and termination. Provider-native DTOs,
optional clients and normalized GenMsg are distinct contracts.

No generic coverage percentage is implied; see the current
[protocol matrix](protocols.md), [coverage](coverage/README.md),
[DTO conventions](dto-conventions.md) and [GenMsg](genmsg.md). Some
documented nested fields remain opaque and streaming/tool-assembly
workflows are not universally complete.

An offline end-to-end [Responses function workflow](../examples/responses-function-workflow/README.md) demonstrates the two typed operations, deterministic mock transport, incremental SSE collector and explicit tool-result continuation; the separate executable Vercel AI SDK test asserts the corresponding SDK behavior without making real requests.

An offline [Anthropic Messages function workflow](../examples/anthropic-function-workflow/README.md) demonstrates typed operation dispatch and tool-result continuation; [Google SDK references](google-sdk-reference.md) compare official and Vercel SDK requests and native replay fixtures.

## Declarative requests and optional provider clients

`wood.req.Declaration.get/post/new(url)` resolves an ordinary request,
without requiring operation metadata. It retains API-base joining, query
and header edits, explicit absolute overrides, and buffered or streamed
transport selection. The shared resolver drops inherited wire defaults
when an origin changes. See [request contract](req.md) for the intentionally
bounded URI syntax.

`wood.api.wecom.client` provides typed GetUser and a direct JSON endpoint
request through shared token caching and business-error handling.
`wood.api.openai.client` optionally binds existing typed or direct
declarations to an explicit endpoint and injects a bearer only at execution.
Neither is required to consume the native schemas. Anthropic Messages and
Count Tokens and Google versioned operation bindings remain directly usable.
No live provider, implicit retry or redirect behavior is claimed. The optional native HTTP StreamTransport over a bare incremental Client.Reactor/Live provides bounded synchronous response delivery and explicit close/cancel. Actual literal-localhost fixture verifies output before EOF and one dial/zero residual handles. See [HTTP adapter](../pkg/req/http/README.md).

The initial `wood.api.grafana.dashboard` prototype classifies dashboard
representation, reported storage and conversion evidence and supports
explicit read selection. An ambiguous 404 does not cause an automatic
classic downgrade. No HTTP client, server probing, write or full Grafana
API coverage is implied. See the [offline evidence](../.agents/logs/credential-foundations-20270102/grafana-dashboard-detection.md).

## Well-known values and open credentials

`wood.wkt.Expiring<T>` owns a value with an explicit wall or monotonic
deadline, requiring a caller-supplied observation; no host clock or cache.
`wood.auth.BearerToken` and `AccessKey` own private textual data and
provide redacted Show plus explicit borrowed reveal; no automatic JSON
serialization or secure-memory guarantee. Native provider credential
representations remain open. WeCom's `ManagedClient` accepts a caller-owned
credential source, including a managed access token without CorpSecret or
Clock, while the static client retains its lightweight monotonic cache.
See [expiry](wkt-expiring.md), [auth](auth.md), and [WeCom](wecom.md).

## JSON and JSON Schema

Strict JSON preserves lexical numeric/presence distinctions, rejects
ambiguous contract fields where required, and supports extension retention.
JSON Schema provides typed authoring, bounded validation and local resource
identifiers/references, including path-local dynamic evaluation. Pattern
matching has an explicitly bounded ECMAScript subset and pinned Unicode
Letter/Decimal_Number data; unsupported regex syntax is rejected. No
external schema retrieval, general regex engine or full meta-schema
validation is implied. See [JSON Schema](jsonschema.md) for exact supported
keywords, official coverage and known reference differences.

## woctl, services and hosts

`wood.service` offers typed local services, public schema metadata, explicit
dynamic calls, catalog snapshots, configured instance/type inspection,
caller-supplied sample validation, and replaceable transport. The product CLI
keeps a separate command tree from Woody. Native loopback and actual
freestanding browser integration demonstrate explicit host-provided effects,
bounded binary/pre-EOF I/O, metadata-only configuration and remote mock
service calls. TLS fixture evidence is not a universal production trust
policy. The standard retry service has a public configuration contract;
typed cross-field invariants and structural validation are distinct.

See [woctl](woctl.md), [config](config.md), and [development](development.md).
`woctl search QUERY --service ID` invokes a typed Search contract through
an explicitly selected configured service. Local fixtures and remote host
fixtures exercise the same contract; no default paid provider is installed.

## Verification

The pinned Blood compiler and native workspace manifests remain the
authority. The ordered WASM registry supports explicit artifact/group
selection and a plan without compiling; the default remains the full suite.
Use `just check`, `just lint`, `just test`, `just ci`,
`just contracts` and the applicable fixture/build/host recipes. Development
reference tests may use pinned Node, Bun, pnpm, Vitest, Python and Playwright;
normal native library consumers and generated parser runtime do not require
them. Hosted Linux/macOS results and platform-specific skipped steps are
tracked separately; [Actions](https://github.com/wenerme/wood/actions)
is the live status source.
