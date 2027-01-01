# Wood

Wener's Blood monorepo for native applications, WebAssembly, developer tools, reusable libraries and agent infrastructure.

Wood follows [Blood](https://github.com/anomalyco/blood) conventions first. [Wode](https://github.com/wenerme/wode) is an organizational reference, not a build-system dependency. This is an intentionally small foundation for long-lived development.

## Quick start

Prerequisites: Blood **0.0.30**, Clang 16+ and LLD (Linux ARM64 needs Clang 18+, or Apple Clang 17+ on macOS), a POSIX shell, curl, tar, and SHA-256 tooling. Wasmtime is needed only for WASM execution and the full CI recipe. Python 3 (standard library only) is needed for the independent fixture contract checks in CI.

    ./scripts/bootstrap --wasmtime
    ./scripts/wood doctor
    ./scripts/wood ci
    ./scripts/wood run retry-delay 3
    # 2000

Bootstrap downloads the pinned released compiler and optional Wasmtime host, validates official archive digests, and installs locally under ignored .wood. There is no mandatory Node.js, pnpm, TypeScript, or Just dependency. Existing exact-version tools can be selected with BLOOD_BIN, BLOOD_CC, and WASMTIME_BIN. See [development](docs/development.md) for Linux, macOS and upgrades.

## Layout

| Directory | Responsibility |
|---|---|
| apps/wood | Native CLI. I/O and composition root. |
| pkg/core | Portable retry policy, typed errors, service/layer, tests and benchmark. |
| pkg/api | Transport-independent API type/registry, provider metadata and typed capability service. |
| pkg/api/openai | OpenAI protocol metadata, Chat and Responses wire schemas and fixtures. |
| pkg/api/anthropic, pkg/api/google, pkg/api/jina | Concrete native protocol and provider metadata; schemas are planned. |
| pkg/api/openrouter | Provider bindings to compatible existing wire protocols and explicit Responses state policy. |
| pkg/api/catalog | Composition of protocol definitions and a separate provider catalog. |
| examples/protocol-wasm | Portable protocol parsing and registry in WASI. |
| examples/wasm | Scalar freestanding WASM export calling the same portable logic. |
| scripts | Pinned bootstrap and thin development recipes. |
| docs | Architecture, setup, compatibility and roadmap. |
| .agents | Project-specific knowledge, ADRs, skills and execution logs. |

Additional apps and packages are created when they have concrete responsibility; established external contracts are an explicit early foundation priority. The workspace globs accommodate growth without placeholder packages.

## Development

| Command | Purpose |
|---|---|
| scripts/wood bootstrap --wasmtime | Install verified toolchains |
| scripts/wood doctor | Check toolchain and inspect dependency graph |
| scripts/wood check | Frozen type and ownership checks |
| scripts/wood lint | Native lint |
| scripts/wood test | Native tests |
| scripts/wood build | Build target/wood |
| scripts/wood run retry-delay 4 | Run the CLI |
| scripts/wood bench | Native statistical benchmark |
| scripts/wood contracts | Verify fixture contracts against the compiled CLI |
| scripts/wood wasm-test | Build and execute freestanding and WASI examples |
| scripts/wood clean | Remove generated target and workspace .blood |
| scripts/wood ci | Dependency resolution, checks and execution tests |

The optional Justfile wraps the same commands (e.g. just ci).

## First vertical slice

A reusable, capability-free retry policy calculates bounded exponential delays, using zero-based attempts: 250ms at 0, 2000ms at 3, capped at 30s. Invalid bounds fail with a typed error; arithmetic saturates without overflow. A typed RetryPolicy service exposes the bounds; the Standard layer is selected at the application's composition root, and tests replace it with a deterministic test layer. The native CLI accepts an unsigned attempt and prints milliseconds; invalid input exits 2. The WASM example exports wood_retry_delay_ms(u32) -> u32 and has no host imports.

The compiled CLI and WASM use the same reusable package; no host capabilities are granted to it. The CLI declares Env and Stdio only; the WASM wrapper declares only a named FFI export, with no imported FFI or dependency grants.

## AI protocol foundations

The API catalog includes six protocol metadata definitions, five provider identities and native OpenAI Chat Completions / Responses wire documents. Inspect metadata and round-trip a fixture without contacting a provider:

    ./scripts/wood build
    target/wood api-info openai-responses
    target/wood protocol-roundtrip chat-request < pkg/api/openai/fixtures/chat-request.json

See [protocol architecture, coverage and compatibility](docs/protocols.md). Wire schemas retain unknown fields and distinguish absent/null/zero; neither protocol client nor cross-protocol conversion is implemented yet.

## Engineering

Blood-native workspace/package manifests and the generated lock are the source of truth. Use full qualified names, cohesive reusable libraries, explicit APIs and capabilities. Read [engineering conventions](docs/architecture.md), [compatibility](docs/compatibility.md), and [roadmap](docs/roadmap.md). Upstream references are pinned in [.agents/docs/blood-upstream.md](.agents/docs/blood-upstream.md). Significant decisions are tracked in [.agents/adr](.agents/adr).

CI builds from a clean checkout and exercises native and WASM execution (initial Linux and macOS jobs both passed in [run 53126655624](https://github.com/wenerme/wood/actions/runs/53126655624)). Local validation and hosted CI status are intentionally distinguished.

## License

MIT.
