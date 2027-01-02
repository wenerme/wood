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

The bootstrap script validates cached releases against pinned official hashes every time, extracts release-matched tools locally, and never installs into system paths. Install compiler/linker prerequisites separately. If using a locally installed Blood, use BLOOD_BIN; it must report exactly the workspace version. BLOOD_CC selects a Clang executable. WASMTIME_BIN overrides the optional host. Blood's package cache must be outside the checkout; BLOOD_CACHE_DIR can point to a user-controlled external directory. CI caches public release archives and narrowly scoped compiler object files/receipts, never dependency packages, workspace/typecheck/test verdict stores or `target/` artifacts. The object cache is an optional acceleration; a cache miss still runs the same clean-checkout gates.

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

### CI object-cache boundary

The pinned Blood [compiler workflow](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/docs/compiler-workflow.md#the-cache)
documents external object caching across clean clones. The CI cache
contains only `objs/o*.o`, `objs/object_receipt/*.k2r` and
`objs/object_receipt/*.k2g`. It excludes ThinLTO/PGO caches and the
checkout store (`v1/ws`), package provenance receipts and test results.
The existing lock hydration, frozen resolution, check, lint, full tests,
native CLI, independent fixture and WASM/browser executions are unchanged.
Set `BLOOD_NO_VERDICT_CACHE=1` in the CI clean-checkout step.

The stable cache key binds OS/architecture, runner image, compiler/linker
and host SDK/runtime versions, workspace/toolchain pin and package lock.
It intentionally does not include a source commit: the compiler's
[object key](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/compiler/emit/cc/objcache.blood)
incorporates emitted IR, target/ABI, CPU, compiler identity, flags and
optimization tier. [Object receipts](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/compiler/emit/object_receipt.blood)
bind a shard's current spec digest and compiler scope to the object's CAS
digest; host receipt reads perform full byte verification, not inherited
stat evidence. `BLOOD_VERIFY_INCREMENTAL=1` additionally
[re-renders shard IR](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/compiler/emit/direct/receipt/verify.blood)
on surviving hits and rejects mismatch without invoking Clang again.
Do not set `BLOOD_VERIFY=1` for this reuse experiment: it selects a
cold receipt oracle instead.

Only successful main-branch push jobs publish on cache miss; PRs may
restore the matching immutable cache but cannot publish it through this
workflow. This assumes trusted main CI and compiler-generated public
objects, not an adversarial cache writer. There are no broad restore-key
prefixes, and caches are not regenerated per source commit. Local runs are
unchanged; CI misses rebuild with the existing commands. A cache hit is
not a test pass. Validate any speed improvement on later real hosted runs
with observed receipt hits and unchanged correctness totals; setup,
restore/save, verification and runner variability may offset build savings.
Actual [hosted observations](measurements/ci-object-cache-changed-source-20270101.json)
include the initial identical-key warm improvement and later changed-source
runs. The 586-test cold clean gate was 209.72 s versus 147.40 s warm
with the same test count; later warm 606- and 630-test gates were
142.67 s and 214.73 s. All verdicts executed and compiler verification
reported zero mismatches. These different source revisions and hosted
runners are not a controlled causal benchmark; archive hits do not
necessarily yield faster gates. The immutable archive is not updated on
a hit, so newly compiled objects do not become part of that archive.

### CI concurrency and platform continuity

Keep distinct concurrency groups by workflow, ref and matrix OS. Linux
jobs and pull-request jobs retain latest-revision cancellation. For non-PR
macOS validation, additionally scope the group to the exact commit SHA:
a newer commit must not replace an older commit merely because it is
still pending. The previous per-ref group canceled a pending main macOS
job (run 53267750137) even though its Ubuntu job succeeded. This follows
the [GitHub concurrency policy](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)
for pending jobs. A repeat of the same SHA can still coalesce.

Distinct groups do not reserve hosted runner capacity or guarantee every
run will finish; they avoid this specific repository-induced cancellation.
Keep the same job names and every validation command; report actual
per-commit platform results, including provider queueing, canceled runs
and failures. Linux success is not macOS success.

## Creating packages

Use blood new pkg/<name> --name wood.<name> --lib or blood new apps/<name> --name wood.<app_namespace> from a verified toolchain. Use unprefixed domain library directories and dotted names for nested packages (e.g. pkg/api/openai is wood.api.openai), descriptive app directories, flat source layout, sibling *_tests.blood. Edit package.blood to explicitly declare src, caps, test_caps and deps. Workspace members glob apps/*, pkg/**, internal/**, examples/*; internal/common uses the native repository restriction; public packages may not depend on it. nested packages should own manifests at a real boundary. Add dependencies by native workspace name with explicit narrow grants, then run blood pkg lock, inspect package.lock, and run CI. Avoid empty scaffolds.

## Dependencies and compiler upgrades

Inspect blood pkg search, blood pkg show and blood pkg graph before adding dependencies; prefer std and official packages. Run blood pkg update intentionally and review lock deltas. Use blood --frozen in tests/builds, and avoid unpinned branch dependencies. For compiler upgrade, review official release notes, update workspace.blood and matching per-platform checksums together, bootstrap, run blood guide upgrading and blood rewrite --to VERSION only on a reviewable change. Run native, WASM, and clean checkout tests; document actual compatibility. Never silently replace a released pin with an unpublished compiler.

## WASM

Run just wasm. Builds a freestanding wasm32-unknown-unknown cdylib with an explicit scalar export. No JS build tooling or browser dependencies. To test with any compatible host, call wood_retry_delay_ms(3) and expect 2000. Wasmtime's scalar invoke flags currently carry an experimental notice; no host APIs are required. Extend WASM at separate boundary packages rather than granting host capabilities to portable domain code.

### WASM verification registry

`scripts/wasm-targets.txt` is the single ordered inventory for WASM
builds and Wasmtime assertions. Each row is
`group|artifact|Blood entrypoint|mode|export|argument:expected;...`.
A `-` argument means no arguments; use a nonnegative decimal argument
for the current scalar ABI. A `-` export means WASI main or a
browser-host-only build; a `-` assertion marks browser-host-only
artifacts and requires a separate host test gate. Expected values
are simple stdout strings, compared exactly after shell trailing
newline removal. The only build modes are `freestanding`
(`--emit cdylib --target wasm32-unknown-unknown`) and `wasi`
(`--target wasm32-wasip1`). Add an artifact once rather than modifying
parallel build and test functions.

```sh
just wasm-plan
just wasm-plan --group google
just wasm-test --artifact jsonschema
just wasm-test --group peg
just wasm                         # all build and host checks (unchanged)
./scripts/wood wasm --group openai # build only
just wasm-browser                 # woctl browser build (unchanged)
```

The runner uses POSIX shell and awk, with no Bun/Node/Python dependency
for the WASM commands. It validates the entire registry before selecting
a group/artifact and rejects duplicate artifacts or invocation
arguments, invalid fields, empty registries and unknown selectors.
A stale output is removed before each selected build and a missing or
empty artifact is an error. Host nonzero exit and unexpected stdout
both fail even if another assertion would pass. Selection does not
change the full CI default; the separate browser-host/browser gates
remain responsible for host-only artifacts. An explicitly selected
host-only artifact has no Wasmtime assertions, so use the browser
build and host verification commands rather than reporting a
successful scalar test.

Migration evidence at 79a8d410: the 143 explicit build/assertion
entries plus the final woctl browser build became 144 registry rows.
The retry probe retains its three argument cases; the protocol WASI
stdout, two zero-valued PEG mismatch probes, and separate browser
ABI exports are unchanged. Running both the old and new scripts
against fake compiler and Wasmtime programs produced identical
ordered 144 build / 145 invocation argument vectors (trace SHA-256
`2d60b34bfcec16ad31e97dbbfaeddc4ae1886f1199375a7cb372c1a18d54f841`).
The immutable historical artifact list and normalized row digest are
in `scripts/wasm-registry-baseline.txt`. The self-test checks the
historical subset in its original order, including expected values,
and compares the actual historical command trace to the pinned
digest; new rows may be inserted in the live registry without
rewriting historical evidence. The live registry is still the only
operational source and every new row is built/tested by default.
Changing an existing baseline contract requires an intentional
review of the pinned migration evidence. This proves command
migration, not actual compiler correctness or performance. The CI self-test `python3 scripts/test-wasm-registry.py`
checks the registry interpreter and negative cases. It also checks the
example manifests: all packages with declared FFI exports or a
`*_wasm` name require a registry row, and each host scalar export
must be declared by its package. At migration, all 143 exporting
example packages plus the WASI protocol package were covered;
17 other examples were native-only Stdio probes. Removing a required
row fails this check even when the remaining plan is well formed.
Add generated probe packages and their registry row together, then run
`just wasm-test --artifact NAME`; the default CI selects the full
registry. The optional
`--compare-legacy PATH` repeats the migration proof if the old
script is available. The actual native/WASM and browser checks
continue to run using their pinned toolchains.

Actual migration verification at 79a8d410 (Linux x86_64, pinned Blood
0.0.30 and Wasmtime 52.0.1, external cache seeded only with the five
verified package dependencies, two compiler jobs): all 144 frozen
builds and 145 host assertions passed in registry order, with the
host-only browser build separately reported. The checked-in lock
remained byte-identical and incremental object verification reported
zero mismatches. The full run used a partially warm object cache
after selected retry, WASI, two expected-zero PEG and browser-only
checks; elapsed 987.617 seconds, target output 64 MB, compiler
cache 1.1 GB. This is an observed end-to-end verification time, not
a cold/warm comparison or an assertion of migration speedup.

For protocol changes, run just contracts (Python 3 standard library only) and just wasm. The optional Wode reference comparison is documented in docs/protocols.md; Node is not needed for ordinary Blood development or the local native/WASM CI recipe; the Linux Actions browser-host/Chromium integration is a separate pinned host-specific gate.

### Search development loop

Woody exposes developer-only `lang search parse`, `fmt` and `normalize`
over the portable public Search package. Use the documented positional
query or explicit bounded UTF-8 stdin; parse and normalize return a
versioned AST JSON format, while format is strict UTF-8 text.
See [Woody Search commands](../tools/woody-lang-search/README.md)
and the independent Wode reference fixtures. This is not part of woctl.

The [host phase evidence](../tools/search-host-phases/README.md) reproduces
exact per-case bytes and eight previous WASM transport counter totals,
and checks a fixed resident result without timing. Output/input length
alone does not identify a bottleneck. Keep the public interface unchanged
until separate encoding and host replay measurements have exact controls.
