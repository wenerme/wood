# Wood

**Reference-driven. Blood-native.** See [development principles](docs/reference-driven.md).

**Capability Completion.** Make useful capabilities discoverable, callable, composable, verifiable and maintainable. See [ADR 0015](.agents/adr/0015-capability-completion.md).

**Schema First:** independently reusable native DTOs and external protocol contracts are fundamental long-term assets. See [architecture, coverage and roadmap](docs/schema-first.md) and [DTO conventions](docs/dto-conventions.md).

Wener's Blood monorepo for native applications, WebAssembly, developer tools, reusable libraries and agent infrastructure.

Woody is the developer toolchain (executable `woody`), while woctl is the independent product CLI. See [Woody and Grammar First](docs/woody.md).

Wood follows [Blood](https://github.com/anomalyco/blood) conventions first. [Wode](https://github.com/wenerme/wode) is an organizational reference, not a build-system dependency. Wood is a long-lived foundation with independent libraries, portable applications and tooling. [Current capabilities and limits](docs/current-capabilities.md) describes the present implementation; [the roadmap](docs/roadmap.md) prioritizes completion of usable workflows.

## Download development builds

Every platform that succeeds at the native/WASM build gate publishes a
downloadable [Actions artifact](https://github.com/wenerme/wood/actions)
(30-day retention). A complete successful main CI publishes an immutable
[develop prerelease](https://github.com/wenerme/wood/releases) tagged by
the full commit SHA. Choose Linux x86_64 or macOS arm64 for `woody` and
`woctl`, or the browser-WASM archive for the local browser demo. See
[development builds](docs/develop-builds.md) for verification and usage.
No normal stable-release tag or latest stable designation is replaced.


## Quick start

Prerequisites: [Just](https://github.com/casey/just) (install with apt or brew), Blood **0.0.30**, Clang 16+ and LLD (Linux ARM64 needs Clang 18+, or Apple Clang 17+ on macOS), a POSIX shell, curl, tar, and SHA-256 tooling. Wasmtime is needed only for WASM execution and the full CI recipe. Python 3 (standard library only) is needed for the independent fixture contract checks in CI.

    just bootstrap
    just fetch
    just doctor
    just check
    just build
    just woody retry-delay 3
    # 2000

Bootstrap downloads the pinned released compiler and optional Wasmtime host, validates official archive digests, and installs locally under ignored .wood. Just is the task runner. Native library consumers and bootstrap do not require Node.js, pnpm or TypeScript. Extended independent-reference and browser verification uses the pinned development-only Node/Bun/pnpm/Vitest/Playwright environment. Existing exact-version tools can be selected with BLOOD_BIN, BLOOD_CC, and WASMTIME_BIN. See [development](docs/development.md) for Linux, macOS and upgrades.

## Layout

| Directory | Responsibility |
|---|---|
| apps/woody | Woody developer toolchain, native composition root. |
| apps/woctl | Independent user-facing product CLI. |
| pkg/retry | Portable retry policy, typed errors, service/layer, tests and benchmark. |
| pkg/api/schema | Transport-independent API type/registry, provider metadata and endpoint bindings. |
| pkg/ai | Model identity and small replaceable model capability contract. |
| pkg/api/openai | OpenAI protocol metadata, Chat, Responses and Embeddings wire schemas and fixtures. |
| pkg/api/anthropic, pkg/api/google | Native Messages, GenerateContent and Interactions DTOs, metadata and fixture contracts. |
| pkg/api/jina | Rerank metadata and native request/response views. |
| pkg/api/openai/operations | Direct Chat/Responses operation binding and typed outcomes over req. |
| pkg/api/wecom, pkg/api/wecom/operations, pkg/api/wecom/client | Native token/user operations and optional stateful token lifecycle client. |
| pkg/api/openrouter | Provider bindings to compatible existing wire protocols and explicit Responses state policy. |
| pkg/api/catalog | Composition of protocol definitions and a separate provider catalog. |
| pkg/json | Strict JSON, field presence, ordered edits and exact integers. |
| pkg/peg | Bounded Peggy-compatible parser, AST, validation, formatting, and standalone typed Blood generation. |
| pkg/query | Portable expression, document-query lowering, and evaluator; no parser dependency. |
| pkg/req | Declarative operations/requests, deterministic merges, injected transport and streaming sink. |
| pkg/jsonschema | Portable JSON Schema authoring and bounded local validation. |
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
| just wasm | Build and execute all registered freestanding and WASI examples |
| just wasm --group peg | Select a registry group |
| just wasm --artifact shared-value | Verify one portable artifact |
| just wasm-plan | Inspect the ordered verification plan without compiling |
| just clean | Remove generated target and workspace .blood |
| just ci | Dependency resolution, checks and execution tests |

The root justfile is the development and CI entry point. Its portable WASM registry selects explicitly declared targets and results while preserving the historical verification sequence. See [development](docs/development.md) for selection, full verification and reproducible migration evidence.

## Try existing capabilities

Build the developer and product executables:

    just build
    target/woody retry-delay 3
    target/woody api-info openai-responses
    target/woody protocol-roundtrip chat-request < pkg/api/openai/fixtures/chat-request.json
    target/woctl service type list --query retry
    target/woctl service type validate-config builtin.retry --input '{"initial_ms":10,"maximum_ms":25}'

These are offline metadata, codec and configuration sample operations.
No provider call is needed. Structural configuration validation is not
equivalent to every typed provider invariant.

For grammar, MiniQuery and structured Document Query, see [Woody](docs/woody.md),
[MiniQuery](docs/miniquery.md) and [Grammar First](docs/grammar-first.md).
Generated frontend migration and more complete application workflows are
explicit integration priorities, detailed in [the roadmap](docs/roadmap.md).

## Engineering

Blood-native workspace/package manifests and the generated lock are the source of truth. Reusable public namespaces are wood.<domain>; the root wood is project identity, not a miscellaneous namespace. See [packages](docs/packages.md), [JSON](docs/json.md), [JSON Schema](docs/jsonschema.md), and [req](docs/req.md). Use full qualified names, cohesive reusable libraries, explicit APIs and capabilities. Read [engineering conventions](docs/architecture.md), [compatibility](docs/compatibility.md), and [roadmap](docs/roadmap.md). Upstream references are pinned in [.agents/docs/blood-upstream.md](.agents/docs/blood-upstream.md). Significant decisions are tracked in [.agents/adr](.agents/adr).

CI builds from a clean checkout and exercises native and WASM execution,
with independent reference and real-browser tests on applicable platforms.
See [current Actions results](https://github.com/wenerme/wood/actions) and
[development](docs/development.md). Local verification, hosted status and
skipped platform-specific checks are distinct.

## License

MIT.

## woctl and portable services

The separate Blood-native `woctl` executable supports typed CLI commands, injected environment and bounded I/O, named contexts, and local typed/dynamic service invocation. Build with `just build`; try `target/woctl service describe retry`, `target/woctl service call retry delay --input '{"attempt":3}'` or `just woctl --help`. The same internal command code compiles to freestanding WASM; see [woctl architecture and verification](docs/woctl.md) and [configuration contexts](docs/config.md). A native loopback-only HTTP profile validates dynamic server-side schema and call over actual wire, while the browser supports bounded incremental binary cat and opt-in non-secret profile storage. Explicit native TLS and browser Fetch fixtures have been exercised; general production transport admission and asynchronous streaming remain separately bounded. The developer executable is Woody, not a second `wood` command.
