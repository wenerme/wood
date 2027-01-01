# Build size and compilation measurements

Wood measures actual Blood output rather than copying npm package-size
heuristics. This is a diagnostic benchmark, not a mandatory binary-size budget.

## Reproduce

Install the pinned toolchain and Clang/LLD using the normal bootstrap. The
benchmark accepts the same `BLOOD_BIN`, `BLOOD_CC`, `BLOOD_WASM_LD` and
`WASMTIME_BIN` overrides as the normal build. Python 3 and Git are required
for this optional diagnostic; the normal Blood library build does not need Node
or Python. Stripping, gzip, Brotli and execution results are recorded separately.

```sh
just size --list
just size --case minimal --case unused-catalog --case unused-public-codec
just size --target native --warm-runs 3
just size --warm-runs 3 --require-wasm-execution
```

Raw baseline records: [contrast](measurements/m1-minimal-contrast.json), [remaining cases](measurements/m1-remaining.json); executable path normalized to blood. Snapshot revision/digest and dirty state are retained.

The underlying entry point is `./scripts/size`. It writes
`target/size/report.json` (or `--output PATH`), prints a concise table, and
returns nonzero on failure. A partial report is explicitly marked
`complete: false`. No generated benchmark app becomes a repository workspace
member. Generated fixtures and caches are temporary and removed afterwards.

Cases:

- **minimal**, **unused-catalog**, **unused-public-codec**: identical minimal
  native entry (no Env) and scalar pure WASM probe, varying only declared deps
  or an otherwise uncalled public function referring to a codec.
- **argument-baseline**: native entry reads argument count; WASM takes an
  explicit scalar argument. The remaining portable workloads use this wrapper.
- **req-resolve**: pure declarative URL/query resolution (not HTTP/TLS).
- **jsonschema-author**: pure JSON Schema construction and encode.
- **retry**: actual `wood.retry.delay_ms`, dynamic attempt.
- **openai-metadata**: construct one concrete protocol definition, inspect it.
- **openai-schema**: decode a valid Chat request, inspect the model field.
- **openai-codec**: parse and re-encode that request, use the result length.
- **openai-chat-raw-roundtrip**, **openai-chat-typed-roundtrip**: same
  current canonical Chat request with text/image parts and explicit false,
  null, zero, and a signed 64-bit seed. Compare legacy validated wire view
  with public typed Request decode/encode.
- **openai-chat-raw-extensions**, **openai-chat-typed-extensions**: same
  request plus unknown duplicate top-level and image-object members, large
  integer and decimal/exponent lexemes and nested unknown false/null.
  Both paths must reproduce the entire canonical fixture exactly before
  their artifact is accepted; these selected fixtures are byte-equal,
  not a general byte-for-byte round-trip claim. Both default/no-argument
  and one-argument variants are executed (WASM scalar 0/1).
- **several-families**: select OpenAI, Anthropic, Google or Jina metadata by a
  runtime scalar. These are metadata definitions, not four complete codecs.
- **metadata-registry**: build and query the actual explicit catalog.
- Full codec registry, actual native HTTP transport and TLS are not measured
  until these implementations exist. A mock request transport is not an HTTP
  or TLS size measurement.

## Method and limits

All cases share a temporary input snapshot of the current `pkg/` sources,
workspace manifest and lock. A case/target gets its own temporary checkout
with those exact inputs. Only one generated app
is added; its exact direct dependencies and capability grants are in its
package manifest. The Git boundary is local-only (no commit, remote or
credentials); cache is a sibling of that checkout. Compiler package/object/store
overrides are cleared and separate external caches are used for each case.
The pinned compiler still has its precompiled standard store; this is a cold
**project cache**, not a compiler-from-source build. The OS page cache and
co-tenant CPU contention are uncontrolled.

- Native: Blood `--frozen build … --release`, on the detected host; measure
  resulting executable bytes. If host `strip` exists, run it on a copy,
  measure the result and execute that copy. Native dynamic loader and shared
  libraries are not included in file size.
- Freestanding WASM: same release command plus `--target
  wasm32-unknown-unknown --emit cdylib` and a single named FFI export. The
  benchmark checks the module import-vector count (zero required) and, when the
  pinned Wasmtime is available, actually invokes it. This is freestanding
  execution, not a browser or WASI compatibility claim. Gzip level 9 with
  deterministic mtime and optional Brotli quality 11 are measured; missing
  Brotli is null, not zero bytes.
- Cold/warm/incremental timings are wall time around the compiler invocation,
  including its normal link/materialization. Cold starts with a fresh compiler cache after locked dependency hydration (timed separately);
  warm repeats the same source/build in that cache after removing only the
  output. `--warm-runs N` records every sample and the median. Incremental
  rebuild changes the entry wrapper's actual return by +1, removes its output
  and uses the same cache. Both the initial and changed artifact must produce
  their expected results. A tiny entry edit is not a dependency-edit benchmark.
- Defaults: `BLOOD_CPU=generic`, `BLOOD_JOBS=1`, release default optimization,
  one warm sample. Change these explicitly with `--cpu`, `--jobs`, and
  `--warm-runs`; results record flags, compiler/host/tool versions, package
  lock and source-tree digests, exact dependency lists and artifact hashes.
  A dirty worktree is marked; don't attribute it to its HEAD alone.

Upstream evidence at pinned revision
[c28f0905](https://github.com/anomalyco/blood/tree/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309):
the [direct emitter](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/compiler/emit/direct.blood)
and its [shard plan](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/compiler/emit/shard/plan.blood)
operate on closed roots and reachable units; that motivates but does not replace
measurement. The [compiler cache guide](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/docs/compiler-workflow.md)
describes checkout-specific stores and external object caches. The
[FFI guide](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/docs/guide/ffi.md)
and [target matrix](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/docs/targets.md)
distinguish scalar export, native libraries and WASI/freestanding host
requirements. Do not infer all generic instantiations, derive-generated code,
static linking or native FFI cost from this suite; those need controlled
follow-up measurements.

## Baseline observation — 2027-01-01

Actual Linux x86_64, glibc 2.41, Blood 0.0.30 (#b47e811c, store
#0a10e4f8), Clang 19.1.7, Wasmtime 52.0.1, generic CPU / one job / one warm
sample. The namespace-migrated source snapshot was dirty relative to
3e3efaa; `pkg_sha256_manifest_digest` was
`a1040a893db97abaa007d2e1357e81cdb03f31547cb4f0df29439a51638e30b8`.
Lock SHA256 `644e6e597701c663a344aedffa6b193726a74d4217bd1ebd767ee48e0d4c3fbb`.
This is a single descriptive baseline, not a claim about another platform.

Initial contrast: both minimal and unused catalog produced 68,992-byte native
executables (68,984 after host strip), and 111-byte freestanding WASM (123
gzip). Both native and WASM initial/one-edit executions were verified.
The uncalled public codec probe produced the same sizes in the focused run.
This establishes that declaring a large unused dependency and exposing this
particular uncalled public function did not increase output bytes in these
builds, not that every unused symbol/dependency or compile-time cost is free.
An explicit export, referenced codec or dynamic registry may have a different
closure. Make package boundaries based on actual domain/dependency/capability
requirements, and keep catalog aggregation opt-in.



### Measured artifacts

| Case | Target | Raw B | Stripped / gzip B | Cold ms | Warm ms | Entry edit ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| minimal | native | 68,992 | 68,984 | 5,297.2 | 178.6 | 148.8 |
| minimal | wasm | 111 | 123 | 23,985.3 | 124.1 | 293.3 |
| unused-catalog | native | 68,992 | 68,984 | 5,712.8 | 152.9 | 181.4 |
| unused-catalog | wasm | 111 | 123 | 23,257.6 | 95.5 | 276.3 |
| unused-public-codec | native | 68,992 | 68,984 | 6,018.6 | 105.5 | 153.1 |
| unused-public-codec | wasm | 111 | 123 | 31,309.1 | 100.0 | 763.7 |
| argument-baseline | native | 118,976 | 118,968 | 5,815.3 | 118.7 | 247.2 |
| argument-baseline | wasm | 111 | 123 | 24,970.0 | 159.0 | 344.9 |
| retry | native | 119,104 | 119,096 | 6,774.4 | 175.0 | 191.4 |
| retry | wasm | 1,673 | 956 | 29,753.4 | 97.1 | 266.4 |
| openai-metadata | native | 120,136 | 120,128 | 6,242.4 | 198.8 | 324.5 |
| openai-metadata | wasm | 9,064 | 3,887 | 27,367.8 | 123.8 | 750.3 |
| openai-schema | native | 359,848 | 359,840 | 14,986.4 | 340.1 | 1,681.6 |
| openai-schema | wasm | 358,369 | 91,279 | 40,348.9 | 211.4 | 6,574.9 |
| openai-codec | native | 383,912 | 383,904 | 15,635.0 | 196.5 | 849.1 |
| openai-codec | wasm | 404,370 | 105,414 | 38,703.3 | 903.6 | 7,144.8 |
| several-families | native | 122,368 | 122,360 | 5,445.1 | 104.7 | 189.6 |
| several-families | wasm | 12,076 | 4,657 | 23,426.8 | 97.0 | 185.4 |
| metadata-registry | native | 126,792 | 126,784 | 6,511.9 | 118.1 | 315.8 |
| metadata-registry | wasm | 18,257 | 7,366 | 26,531.0 | 256.0 | 304.2 |

All 20 target/case rows executed correctly before and after a real entry edit;
cold and warm artifact bytes matched. The baseline host did not have the Brotli
command, so Brotli measurements are unavailable for this run.

The native minimal probe is a dynamically linked ELF executable, so its
on-disk size excludes system shared libraries. Adding the native environment
argument reader alone increases native output size substantially. Compare
portable workloads to the argument baseline, rather than to the bare entry.

The actual Chat codec cost dominates metadata: native output is 383,912 B
and freestanding WASM 404,370 B, versus 120,136 B and 9,064 B for one metadata
definition. This isolates a specific JSON decode/encode path; it is not the
cost of every OpenAI schema. Selecting four provider metadata definitions is
smaller than constructing the full catalog. Keep protocol-specific entry
points usable independently of that catalog.

## M5 recheck and new foundation cases

These are later development snapshots based on M4, with the exact package manifest digests and dirty states recorded, not the same source tree as M1. [Native report](measurements/m5-native-recheck.json); [WASM report](measurements/m5-wasm-recheck.json). Native minimal/unused-catalog remain equal. Both WASM workloads executed under Wasmtime with no host imports.

| Case | Target | Raw B | Stripped / gzip B | Cold ms | Warm ms | Entry edit ms |
|---|---|---:|---:|---:|---:|---:|
| minimal | native | 68,992 | 68,984 | 6,822.1 | 201.5 | 233.2 |
| unused-catalog | native | 68,992 | 68,984 | 7,578.7 | 255.8 | 390.6 |
| req-resolve | native | 206,856 | 206,848 | 11,388.7 | 597.3 | 720.0 |
| jsonschema-author | native | 178,320 | 178,312 | 9,873.0 | 154.4 | 732.5 |
| req-resolve | wasm | 104,767 | 34,591 | 29,430.6 | 107.9 | 540.2 |
| jsonschema-author | wasm | 133,362 | 38,283 | 28,941.6 | 144.3 | 2,487.6 |

Separate pinned compiler self-profile namespace probe (single run): cold check 41.79 ms, 8 source batches rechecked; warm 16.75 ms, 0; equivalent body edit 15.56 ms, 1; subsequent warm 3.91 ms. This limited probe supports using domain boundaries, not a universal incremental compilation guarantee.

## woctl foundational size probes

[Measured report](measurements/woctl-foundation.json), base b156785; only the
measurement script differed from that source checkout. Blood 0.0.30, Clang/LLD
19.1.7, Wasmtime 52.0.1, Linux x86_64 generic CPU, one compiler job and warm build.
Both native and freestanding artifacts executed correctly before and after a
real entry edit, and warm output bytes matched cold. WASM import count was zero.

| Case | Target | Raw B | Stripped / gzip B | Hydrate ms | Cold ms | Warm ms | Edit ms |
|---|---|---:|---:|---:|---:|---:|---:|
| cli-parse | native | 590304 | 590296 | 26202 | 19845 | 354 | 2551 |
| cli-parse | wasm | 852426 | 221392 | 26796 | 57624 | 568 | 618 |
| service-typed | native | 397832 | 397824 | 28190 | 15318 | 229 | 910 |
| service-typed | wasm | 433264 | 114149 | 23975 | 43628 | 429 | 6939 |

The parser probe executes one derived typed CLI with one numeric flag and no
host environment; the service probe exercises a typed schema definition and
JSON input/output validation, not live network dispatch. These sizes are not
additive: both may share standard library code in a combined binary.
Brotli was unavailable. The current HTTP-enabled workspace requires all
member manifests, including the app's explicit TLS dependency, for locked
resolution. A pkg-only snapshot can now fail during dependency resolution.
The benchmark copies actual workspace members (excluding local build/dependency
directories), hydrates the existing lock, checks byte equality, then frozen
verifies dependencies before timed compilation. This retains independent caches
per probe but reports network acquisition separately. No TLS/native HTTP
execution size claim is made.

## Schema First typed/raw closure probes

The four Chat round-trip cases use the actual public `wood.api.openai.chat.Request`
and legacy `wood.api.openai.ChatRequest`, with the same provider package
dependency and identical wire inputs within each raw/typed pair. They reuse
the unknown-member retention and explicit presence semantics in
`pkg/api/openai/chat/request_tests.blood` and
`pkg/api/wire/extensions.blood`. The extension fixtures are authored
independently (not generated by the implementation being measured), and
intentionally include duplicate unknown members. All accepted cases require
full encoded-string equality before reading the model; a length-only check
would hide data loss. Known field order in these fixtures is chosen to match
the documented deterministic typed codec order.

```sh
just size --case openai-chat-raw-roundtrip --case openai-chat-typed-roundtrip \
  --case openai-chat-raw-extensions --case openai-chat-typed-extensions \
  --require-wasm-execution
```

This compares reachable release artifacts and compiler cold/warm/entry-edit
times. It is not a per-request performance or allocation benchmark. The
extension-rich inputs contain more literal bytes, so differences between
extension-rich and extension-free builds include data as well as code.
Compare raw versus typed within each identical-input pair. Do not infer a
general unknown-member runtime/storage cost or a full provider registry
closure from these cases. No new measurement receipt is established until
the actual builds and both executions pass.

### Verified direct portable closure baseline

[Direct probe receipt](measurements/chat-typed-direct-closure.json): exact
source main `1d7ce8f425448a3606918b3a78b7a473d44cc1c8`, Blood 0.0.30,
Clang/LLD19.1.7, Wasmtime52.0.1, Linux x86_64. All eight release artifacts
executed both input variants successfully (exact output, model lengths 3/4).
All four freestanding modules had zero imports. This uses the exact same
probe source and manifests as `scripts/size` in a narrower scratch
workspace with explicit members `pkg/api/openai`, `pkg/api/schema`,
`pkg/api/wire`, `pkg/json`, `pkg/jsonschema`, and the generated app (not
the nested operations package). It uses one shared compiler cache, not the
isolated project caches of `just size`; no cold/warm/entry-edit timing
measurement has been established by this direct run. Reproduce the direct
closure separately (the wrapper reuses the existing size script's cases,
source/manifest generation, execution and checksum helpers):

```sh
./scripts/size-chat-closure /absolute/path/to/scratch
# Or materialize the same probe source without compiling:
./scripts/size-chat-closure /absolute/path/to/scratch --prepare-only
```

The wrapper's preparation-only output has been checked byte-for-byte
against all eight measured probe source files, manifests, and workspace.
It retains the isolated scratch artifacts for inspection, with no remote
dependency hydration. Both raw and typed paths produce the same canonical
output, but the typed codec performs additional structural validation and
field projection; equal results do not mean equal internal work.

| Canonical Chat round-trip | Native raw B | Native typed B | WASM raw B | WASM typed B |
|---|---:|---:|---:|---:|
| Known fields (247/248 input bytes) | 389224 | 591512 | 404528 | 687274 |
| Unknown extensions (370/371 input bytes) | 389480 | 591768 | 404776 | 687514 |

The typed codec's reachable additional implementation is 202,288 bytes in
these native probes and approximately 283 KB in these freestanding probes.
The larger extension fixture changes the artifact mostly by its embedded
literal bytes; both variants exercise the same codec, so these size
differences are **not** a measurement of unknown-member allocations or
per-message runtime cost. Further runtime profiling needs independent
same-result decode/encode workloads with a range of extension sizes.
