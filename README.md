# Wood

**Reference-driven. Blood-native.** See [development principles](docs/reference-driven.md).

**Schema First:** independently reusable native DTOs and external protocol contracts are fundamental long-term assets. See [architecture, coverage and roadmap](docs/schema-first.md) and [DTO conventions](docs/dto-conventions.md).

Wener's Blood monorepo for native applications, WebAssembly, developer tools, reusable libraries and agent infrastructure.

Woody is the developer toolchain (executable `woody`), while woctl is the independent product CLI. See [Woody and Grammar First](docs/woody.md).

Wood follows [Blood](https://github.com/anomalyco/blood) conventions first. [Wode](https://github.com/wenerme/wode) is an organizational reference, not a build-system dependency. This is an intentionally small foundation for long-lived development.

## Quick start

Prerequisites: [Just](https://github.com/casey/just) (install with apt or brew), Blood **0.0.30**, Clang 16+ and LLD (Linux ARM64 needs Clang 18+, or Apple Clang 17+ on macOS), a POSIX shell, curl, tar, and SHA-256 tooling. Wasmtime is needed only for WASM execution and the full CI recipe. Python 3 (standard library only) is needed for the independent fixture contract checks in CI.

    just bootstrap
    just fetch
    just doctor
    just ci
    just woody retry-delay 3
    # 2000

Bootstrap downloads the pinned released compiler and optional Wasmtime host, validates official archive digests, and installs locally under ignored .wood. Just is the task runner; there is no mandatory Node.js, pnpm or TypeScript dependency. Existing exact-version tools can be selected with BLOOD_BIN, BLOOD_CC, and WASMTIME_BIN. See [development](docs/development.md) for Linux, macOS and upgrades.

## Layout

| Directory | Responsibility |
|---|---|
| apps/woody | Woody developer toolchain, native composition root. |
| apps/woctl | Independent user-facing product CLI. |
| pkg/retry | Portable retry policy, typed errors, service/layer, tests and benchmark. |
| pkg/api/schema | Transport-independent API type/registry, provider metadata and endpoint bindings. |
| pkg/ai | Model identity and small replaceable model capability contract. |
| pkg/api/openai | OpenAI protocol metadata, Chat, Responses and Embeddings wire schemas and fixtures. |
| pkg/api/anthropic, pkg/api/google | Native Messages / GenerateContent views and metadata. |
| pkg/api/jina | Rerank metadata and native request/response views. |
| pkg/api/openai/operations | Direct Chat/Responses operation binding and typed outcomes over req. |
| pkg/api/wecom, pkg/api/wecom/operations, pkg/client/wecom | Native token/user operations and optional stateful token lifecycle client. |
| pkg/api/openrouter | Provider bindings to compatible existing wire protocols and explicit Responses state policy. |
| pkg/api/catalog | Composition of protocol definitions and a separate provider catalog. |
| pkg/json | Strict JSON, field presence, ordered edits and exact integers. |
| pkg/peg | Portable Peggy-compatible bootstrap syntax parser, AST and inspection. |
| pkg/query | Portable expression, document-query lowering, and evaluator; no parser dependency. |
| pkg/req | Declarative operations/requests, deterministic merges, injected transport and streaming sink. |
| pkg/jsonschema | Portable JSON Schema authoring and representation. |
| pkg/api/wire | Shared protocol shape helpers and wire diagnostics on top of JSON. |
| pkg/sse | Incremental bounded SSE framing, independent of HTTP. |
| pkg/api/genmsg | Open Responses-inspired items, messages, tools, usage, semantic events and service contract. |
| pkg/api/genmsg/adapter/openai | OpenAI projections, Chat streaming collection, and loss-aware text emission. |
| pkg/api/genmsg/adapter/anthropic, pkg/api/genmsg/adapter/google | Representative native-to-normalized projections. |
| pkg/api/genmsg/collect | Pure semantic stream collector with lifecycle and terminal checks. |
| examples/protocol-wasm | Portable protocol parsing and registry in WASI. |
| examples/wasm | Scalar freestanding WASM export calling the same portable logic. |
| internal/common | Repository-internal shared experiments and offline demo helpers; public packages must not depend on it. |
| scripts | Pinned bootstrap and thin development recipes. |
| docs | Architecture, setup, compatibility and roadmap. |
| .agents | Project-specific knowledge, ADRs, skills and execution logs. |

Additional apps and packages are created when they have concrete responsibility; established external contracts are an explicit early foundation priority. The workspace globs accommodate growth without placeholder packages.

## Development

| Command | Purpose |
|---|---|
| just bootstrap | Install verified toolchains |
| just fetch | Hydrate and verify pinned dependencies; refuse lock drift |
| just doctor | Check toolchain and inspect dependency graph |
| just check | Frozen type and ownership checks |
| just lint | Native lint |
| just test | Native tests |
| just build | Build target/woody and target/woctl |
| just build-woody | Build the developer toolchain only |
| just woody retry-delay 4 | Run the developer toolchain |
| just bench | Native statistical benchmark |
| just size | Reproducible release binary/WASM sizes and compile timings, see docs/size.md |
| just contracts | Verify fixture contracts against the compiled CLI |
| just codec-gen-check | Verify experimental deterministic codec generation output |
| just wasm | Build and execute freestanding and WASI examples |
| just clean | Remove generated target and workspace .blood |
| just ci | Dependency resolution, checks and execution tests |

The root justfile is the development and CI entry point. It invokes small scripts that call the pinned Blood CLI directly; no additional build system.

## First vertical slice

A reusable, capability-free retry policy calculates bounded exponential delays, using zero-based attempts: 250ms at 0, 2000ms at 3, capped at 30s. Invalid bounds fail with a typed error; arithmetic saturates without overflow. A typed wood.retry.Policy service exposes the bounds; the Standard layer is selected at the application's composition root, and tests replace it with a deterministic test layer. The native CLI accepts an unsigned attempt and prints milliseconds; invalid input exits 2. The WASM example exports wood_retry_delay_ms(u32) -> u32 and has no host imports.

The compiled CLI and WASM use the same reusable package; no host capabilities are granted to it. The CLI declares Env and Stdio only; the WASM wrapper declares only a named FFI export, with no imported FFI or dependency grants.

## AI protocol foundations

The API catalog includes eight protocol metadata definitions, five provider identities and native OpenAI Chat, Responses, Embeddings and Models, Anthropic Messages and Count Tokens, Gemini GenerateContent and Jina Rerank wire documents. Inspect metadata and round-trip a fixture without contacting a provider:

    just build
    target/woody api-info openai-responses
    target/woody protocol-roundtrip chat-request < pkg/api/openai/fixtures/chat-request.json

See [protocol architecture, coverage and compatibility](docs/protocols.md). Wire schemas retain unknown fields and distinguish absent/null/zero; The genmsg adapter projects native documents into a shared capability IR and preserves their source. Responses SSE and Chat chunk collection work offline. Text-only Chat ↔ Responses and Anthropic → OpenAI emission reports explicit losses. Native HTTP execution and broader conversion remain future work. See [genmsg architecture](docs/genmsg.md).

## Engineering

Blood-native workspace/package manifests and the generated lock are the source of truth. Reusable public namespaces are wood.<domain>; the root wood is project identity, not a miscellaneous namespace. See [packages](docs/packages.md), [JSON](docs/json.md), [JSON Schema](docs/jsonschema.md), and [req](docs/req.md). Use full qualified names, cohesive reusable libraries, explicit APIs and capabilities. Read [engineering conventions](docs/architecture.md), [compatibility](docs/compatibility.md), and [roadmap](docs/roadmap.md). Upstream references are pinned in [.agents/docs/blood-upstream.md](.agents/docs/blood-upstream.md). Significant decisions are tracked in [.agents/adr](.agents/adr).

CI builds from a clean checkout and exercises native and WASM execution (initial Linux and macOS jobs both passed in [run 53126655624](https://github.com/wenerme/wood/actions/runs/53126655624)). Local validation and hosted CI status are intentionally distinguished.

## License

MIT.

## woctl and portable services

The separate Blood-native `woctl` executable supports typed CLI commands, injected environment and bounded I/O, named contexts, and local typed/dynamic service invocation. Build with `just build`; try `target/woctl service describe retry`, `target/woctl service call retry delay --input '{"attempt":3}'` or `just woctl --help`. The same internal command code compiles to freestanding WASM; see [woctl architecture and verification](docs/woctl.md) and [configuration contexts](docs/config.md). A native loopback-only HTTP profile validates dynamic server-side schema and call over actual wire, while the browser supports bounded incremental binary cat and opt-in non-secret profile storage. Audited native TLS, browser Fetch and generalized asynchronous commands remain next stages. The existing `wood` CLI is retained.
