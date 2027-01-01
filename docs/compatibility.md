# Compatibility and verification

Blood is pre-1.0; source, runtime and package APIs can change. Do not treat compiler-family behavior or development-branch features as a stable contract. The pin is official v0.0.30, release tag c28f09053cb2fdabfd3bd6ee6aa8222ad3614309; the actual released binary reports blood 0.0.30 (#b47e811c, store vintage #0a10e4f8). This distinction is expected for the released build.

The official compiler supports Linux x86_64-v3 and arm64 (glibc >=2.27), macOS 15+ arm64. Clang 16+ generally, >=18 on non-Apple ARM64 or Apple Clang >=17, and LLD for WASM. The upstream setup-blood action at this release supports Linux x86_64 and macOS arm64; Wood's checksum-verified bootstrap also lists the official Linux arm64 archive.

Initial local validation: Linux x86_64, Debian 13, Clang 19.1.7, Wasmtime 52.0.1. Native compiler, frozen workspace checks, native tests/CLI and freestanding WASM execution are verified during initialization. See .agents/logs for concrete results. Hosted macOS 15 native and WASM CI passed on the initial release; Linux arm64 remains unverified. Neither is locally verified hardware. GitHub Actions is a separate run; inspect its actual check status.

The native standard library and supported WASM surface differ. Keep host actions out of portable packages. The retry example uses no WASM imports, no dynamic loading or browser glue, and only a scalar export. The protocol example uses WASI Preview 1 Stdio at its entry point; its libraries remain capability-free. See [protocols](protocols.md) for JSON and Wode compatibility limitations. Wasmtime invoke's CLI may emit an experimental notice. No dependency download or registry is needed for this first workspace; package.lock has no external entries.
