# 2027-01-01 — initialize Wood

Reviewed Wode, official Blood release and three downstream native repositories; exact revisions in .agents/docs/blood-upstream.md. Started from the actual blood new wood --workspace scaffold and three native package scaffolds, then replaced placeholder code.

Verified locally on Linux x86_64 (Debian 13):
- Blood 0.0.30 (#b47e811c, store vintage #0a10e4f8), official archive SHA256 matched; Clang/LLD 19.1.7; Wasmtime 52.0.1.
- blood pkg lock generated package.lock with zero external deps; workspace graph wood→wood_core and wood_wasm→wood_core.
- scripts/bootstrap --wasmtime and scripts/wood doctor succeeded using verified archives.
- scripts/wood ci succeeded: frozen dependency fetch, check, no lint findings, 4/4 native unit tests, native application build and 6 CLI positive/negative cases, freestanding WASM build and Wasmtime calls 0→250, 3→2000, 100→30000; lock bytes unchanged.
- scripts/wood run retry-delay 3 printed 2000; one statistical retry benchmark ran (short local smoke run, not a performance baseline).
- Direct Node WebAssembly host sanity check confirmed zero imports and the expected 3 scalar results before using the pinned Wasmtime host. Node is not a Wood dependency.

Corrections from actual compiler diagnostics: qualified names instead of use; Copy derivation for value types; exhaustive typed catches; Clang required for native link; Blood rejects package caches inside checkout; Wasmtime needs a writable external cache. No unpublished compiler modifications.

Local validation does not establish macOS/ARM64 hardware or hosted GitHub Actions status; report those separately.

Clean-checkout verification: cloned local initial commit e2bcf01fea8d34d365850bbc12d8c3b2b50572da into a new directory, downloaded and SHA-verified both published archives again, used fresh absolute external Blood/Wasmtime caches, ran scripts/wood ci successfully, and verified git diff and git status were empty. A first trial used a cache path with a dot segment and Blood correctly refused it; rerun used fresh absolute canonical directories. No product or test assertions were weakened.

Hosted verification: main 1928ec010baa958f8c5d27adc651307103e59e9a, GitHub Actions run 53126655624, both Linux (Ubuntu 24.04) and macOS (macos-15) native + WASM clean checkout jobs succeeded (39s and 53s respectively). Linux ARM64 remains unverified. GitHub emitted an action-runtime Node 20 deprecation notice for checkout/cache; this is not a Wood build dependency.
