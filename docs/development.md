# Development

## Prerequisites

Blood 0.0.30 is pinned in workspace.blood. The released compiler contains a matching standard store; do not mix releases. Clang and LLD are required for native/WASM linking. Install Just as the task runner (apt install just or brew install just); tested locally with Just 1.40.0.

- Linux x86_64: e.g. Ubuntu 24.04, install clang and lld using the distribution package manager; Clang >=16. Official release requires x86-64-v3 and glibc >=2.27.
- Linux arm64: official compiler archive is available; use Clang >=18 and LLD. Not locally tested here.
- macOS Apple Silicon: macOS 15+, Apple Clang >=17 or Homebrew LLVM, plus LLD for WASM. If needed install llvm and lld with Homebrew and add their bin directories to PATH. Intel macOS is not a published native compiler target at this pin. Hosted macOS 15 execution passed initial CI; local Mac hardware remains untested.
- Optional Wasmtime 52.0.1, pinned archive hashes in scripts/checksums.sha256; bootstrap --wasmtime installs it. It is only a host for executing the WASM example.

    just bootstrap
    just fetch
    just doctor

The bootstrap script validates cached releases against pinned official hashes every time, extracts release-matched tools locally, and never installs into system paths. Install compiler/linker prerequisites separately. If using a locally installed Blood, use BLOOD_BIN; it must report exactly the workspace version. BLOOD_CC selects a Clang executable. WASMTIME_BIN overrides the optional host. Blood's package cache must be outside the checkout; BLOOD_CACHE_DIR can point to a user-controlled external directory. CI only caches public release archives, not private package data or compiled project output.

## Normal flow

    just check
    just lint
    just test
    just build
    just woody retry-delay 3
    just bench
    just wasm-test
    just ci

The root justfile delegates to thin scripts and Blood; use blood guide and blood <verb> -h for actual flags. No mandatory package manager besides Blood. On a clean cache, Blood 0.0.30 cannot hydrate provenance receipts with `--frozen pkg fetch`. `just fetch` fetches the checked-in locked packages, compares the lock byte-for-byte before continuing, and verifies with frozen fetch. All subsequent check/test/build run frozen. The CI recipe checks frozen dependency resolution, native tests and real CLI behavior, plus the scalar Wasmtime calls and the WASI protocol/adapter/SSE example. It checks the lock remains byte-identical. Clean only removes generated target and .blood, not shared caches or toolchains.

## Creating packages

Use blood new pkg/<name> --name wood.<name> --lib or blood new apps/<name> --name wood.<app_namespace> from a verified toolchain. Use unprefixed domain library directories and dotted names for nested packages (e.g. pkg/api/openai is wood.api.openai), descriptive app directories, flat source layout, sibling *_tests.blood. Edit package.blood to explicitly declare src, caps, test_caps and deps. Workspace members glob apps/*, pkg/**, internal/**, examples/*; internal/common uses the native repository restriction; public packages may not depend on it. nested packages should own manifests at a real boundary. Add dependencies by native workspace name with explicit narrow grants, then run blood pkg lock, inspect package.lock, and run CI. Avoid empty scaffolds.

## Dependencies and compiler upgrades

Inspect blood pkg search, blood pkg show and blood pkg graph before adding dependencies; prefer std and official packages. Run blood pkg update intentionally and review lock deltas. Use blood --frozen in tests/builds, and avoid unpinned branch dependencies. For compiler upgrade, review official release notes, update workspace.blood and matching per-platform checksums together, bootstrap, run blood guide upgrading and blood rewrite --to VERSION only on a reviewable change. Run native, WASM, and clean checkout tests; document actual compatibility. Never silently replace a released pin with an unpublished compiler.

## WASM

Run just wasm. Builds a freestanding wasm32-unknown-unknown cdylib with an explicit scalar export. No JS build tooling or browser dependencies. To test with any compatible host, call wood_retry_delay_ms(3) and expect 2000. Wasmtime's scalar invoke flags currently carry an experimental notice; no host APIs are required. Extend WASM at separate boundary packages rather than granting host capabilities to portable domain code.

For protocol changes, run just contracts (Python 3 standard library only) and just wasm. The optional Wode reference comparison is documented in docs/protocols.md; Node is not needed for ordinary Blood development or the local native/WASM CI recipe; the Linux Actions browser-host/Chromium integration is a separate pinned host-specific gate.
