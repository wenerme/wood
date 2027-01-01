# Contributing

Read [AGENTS.md](AGENTS.md), [architecture](docs/architecture.md), [packages](docs/packages.md), and the relevant protocol documentation before editing. Keep changes scoped to a real domain, with explicit capabilities and direct dependencies. Use the pinned compiler and prefer std over redundant wrappers.

    just bootstrap
    just doctor
    just check
    just lint
    just test
    just contracts
    just wasm
    just ci

Add sibling tests, keep accepted external fixture semantics, and record known unsupported or lossy conversions explicitly. Do not claim WASI validation proves browser compatibility. Keep app composition at its boundary; portable code must not import networking or implicit global providers. Document material decisions in .agents/adr and measured results with actual commands/versions.
