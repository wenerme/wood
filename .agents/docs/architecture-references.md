# Architecture research ledger

Actual source revisions reviewed during M0–M6; these are references, not runtime dependencies.

| Reference | Observed pattern and Wood decision |
|---|---|
| [Blood](https://github.com/anomalyco/blood/tree/c28f09053) | TLS/x509 and nested TLS I/O/FFI boundaries, public and internal HTTP packages. Follow native workspace and explicit capability boundaries. Compiler 0.0.30 is the tested contract, not the upstream development branch. |
| [Switchblade](https://github.com/anomalyco/switchblade/tree/ee6865118d53f5c79b5e931be43403c145902505) | App composition owns broad capabilities; plugin ABI versioned separately. Do not introduce plugin runtime prematurely. |
| [Blood-web](https://github.com/anomalyco/blood-web/tree/8c85c3e72a82c64792a0ede1a312526b9948f596) | Pure web logic separated from HTTP network capability. Follow similar declaration/execution boundaries. |
| [Bloodshot](https://github.com/anomalyco/bloodshot/tree/a4ad8321fb685638162e38f2cd6b572f6c2b6d7e) | App composition root; GPU/UI/audio split by host concerns. |
| [type-o](https://github.com/oorestisime/type-o/tree/a183c25d0ce76ac4562d199b47b70fe36552dc20) | AI request/response types and derives; tightly coupled HTTP is not a model for portable wire schemas. |
| [bloody-agents](https://github.com/hlix-ai/bloody-agents/tree/1910b5482e3dd30b8789035c29c4709c5792c1c9) | Storage service and memory layer demonstrate native replaceability. |
| [plasma](https://github.com/hlix-ai/plasma/tree/e598e66b55eae482f6ce9bff5a2ad03b47465f7c) | Pure core versus serving effects; declarative Route/OperationSpec and TestClient. |
| [spatter](https://github.com/rvcas/spatter/tree/7e1a68dfb01dbce2779e3299ffa947d6d9a753db) | Semantic SQL subnamespaces and typed AST. Prefer meaningful names rather than redundant prefixes. |
| [Wode](https://github.com/wenerme/wode/tree/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d) | Internal common for app-shared experiments, low-level utilities, higher-level common and external API/client boundaries. Retain stable protocol identifiers; native wire unions and provider routing motivate a separate normalized IR. |
| [go-req](https://github.com/wenerme/go-req/tree/5bff1aa58f32930b0813729ada65f8ae631650e5) | Request declaration/composition before execution, defaults and hooks. Adopt explicit typed edits rather than dynamically typed options. |
| [go-wecom](https://github.com/wenerme/go-wecom/tree/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962) | Shared request processing, token management and business-level response errors. Stateful client only where it adds meaning beyond standalone operations. |

See [compiler behavior](../../docs/packages.md), [request decisions](../../docs/req.md), [protocol coverage](../../docs/protocols.md), and [upstream skills and sources](blood-upstream.md). Community releases differ from the pinned compiler; no dependency on their unreleased implementation.
