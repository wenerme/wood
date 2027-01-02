# Development roadmap

Wood's long-term goals remain Schema First, Declarative First, Grammar First, Service First,
Library First, Blood-native, Reference-driven Development, Portable by
Design, Dogfooding, Minimal Runtime Dependencies, Developer Productivity
and Capability Completion.

See the [current capability guide](current-capabilities.md) for what can be
used today, and [architecture](architecture.md) for stable boundaries.
The [historical phase baseline](../.agents/logs/capability-completion-20270102/README.md)
records the initial audit and measured CI evidence; it is not a continuously
updated status dashboard.

## Current engineering phase: integration and completion

| Track | Priority | Deliverable |
|---|---|---|
| C0 Audit | P0 | Identify obsolete guidance, regressions and missing application integrations, then implement. |
| C1 Woody/workspace | P0 | Generated MiniQuery AST/format/evaluation through Woody with explicit legacy migration; workspace-aware script dependencies, native metadata and useful inspection. |
| C2 Verification | P0 | Inventory and consolidate repetitive build/invocation declarations; prove exact selections, coverage, failures and reproducibility before removing duplication. |
| C3 References | P1 | Executable pinned provider SDK/mock transport, Vercel AI SDK and focused property/differential coverage; distinguish native and normalized semantics. |
| C4 Complete workflows | P1 | Generated MiniQuery; compile-once streaming Document Query; deterministic offline AI tool continuation; useful typed Service/local/remote/mock/CLI integration; standalone parser generation and consumption. |
| C5 Maintainability | P1 | Current-state guides, readable active handwritten source, architecture review, cache/CI sustainability, comparable performance evidence. |

These are coordinated tracks, not prerequisites that block one another.
Milestone acceptance is a verified usable workflow, not the number of types,
files or commits. Record unresolved limits before migrating defaults.

## Declarative First (parallel priority)

- Simplify ordinary HTTP declarations, predictable API-base URL joining and absolute overrides, deterministic composition and explicit origin isolation. Preserve the current operation path.
- Move WeCom optional client into its provider domain; validate typed and direct requests through shared token/error handling. Prove OpenAI direct and typed use, Anthropic Messages/Count Tokens, and Google GenerateContent/Interactions through offline consumer workflows.
- Follow [ADR 0016](../.agents/adr/0016-declarative-first.md); demonstrate actual compiled before/after examples and keep Schema First/C0–C5 moving.

## WKT and lightweight credentials (parallel priority)

- A0: actual pinned Blood/Wode/OAuth/Grafana reference research and type ownership.
- A1: portable owned Expiring<T>, explicit time domains; no cache, scheduler or host clock in well-known types.
- A2: minimal redacted generic credential data, open native provider-specific representations, coherent snapshots.
- A3: compare compiled static values and native explicit provider/service/layer mechanisms; no generic framework without evidence.
- A4/A5: preserve ordinary WeCom usage and direct/typed client execution; support externally owned credential snapshots and tokens with offline isolation/expiry/error tests and portable consumer examples.
- Provider adapters preserve actual upstream compatibility knowledge; defer full Grafana migration. See [ADR 0017](../.agents/adr/0017-well-known-types-and-credential-boundaries.md).

## Continue independent foundations

- [Schema First (S0–S4)](schema-first.md) and [coverage](coverage/README.md):
  native OpenAI, Anthropic and Google contracts; comprehensive typed nested
  fields, unions, serialization, streaming and offline continuation with
  independent oracle evidence. Raw passthrough is not typed coverage.
- [Grammar First](grammar-first.md), [MiniQuery](miniquery.md) and
  [Woody](woody.md): progress PEG semantics and language-level usable
  parsers, query evaluation, SQL dialects and measured compatibility.
  Lexical components and scoped generator support do not mean a full SQL parser.
- [woctl/Service/WASM](woctl.md): useful stable service contracts and typed
  operations, explicit local and remote invocation, narrow host capabilities,
  native and browser parity, and bounded stream effects. Do not infer
  unrestricted external transport or generalized async support from fixtures.
- [Development and reference-driven workflows](reference-driven.md):
  pin the actual compiler and reference implementations, improve developer
  feedback and reproducible performance verification.

Avoid initiating unrelated platforms while completing these workflows.
Potential future work remains native desktop/UI, portable plugins, database
drivers, Go/Bun interop, agent infrastructure, MCP/ACP, Chord, NATS/RPC and
event delivery, when concrete application requirements justify the boundary.
