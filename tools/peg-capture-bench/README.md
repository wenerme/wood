# PEG native value-capture benchmark (action-free subset)

This is a **second, semantically closer baseline** than the separate
recognition-only benchmark. It compares the same action-free output values
of Peggy 5.1.1 and the generated Blood capture parser, not just acceptance.
Full Peggy, host actions, semantic predicates, unsupported classes/delimited
repetitions and Wode grammar compatibility are not measured here.

The tracked corpus contains exactly the 132 independent input/start-rule
pairs from the capture oracle: 41 accepted, 91 rejected. Before any timed
samples, the JS parser, native executable and freestanding WASM guest
independently compare every complete result tree against the official
reference: UTF-16 text (including lone surrogates), ordered nested arrays,
Null, Undefined, and ordinary rejection. An unexpected resource error is
a failure, not a match or rejection.

The measured operation constructs the parse result and traverses the
complete tree with the same additive checksum in each implementation:
text = 11 + unit count + UTF-16 code-unit sum; list = 17 + child count +
recursive child sums; null = 23; undefined = 29; rejection = 31. Each timed
batch verifies the aggregate checksum and each input's expected acceptance.
The checksum is deliberately cheap, not collision-resistant; ordered exact
value comparison is a separate required preflight. No JSON serialization,
UTF-8 conversion, tree printing or outside-the-guest per-case WASM
marshaling is included.

Two workloads are reported separately:

- Mixed: all 132 cases, in the tracked order.
- Accepted only: the 41 valid cases, preserving their relative order.

Although accepted results are now equivalent, internal algorithms,
representations and budgets differ. In particular Blood's bounded capture
charges steps/depth/text-copy operations and uses an owning typed tree;
Peggy constructs native JS arrays/strings, and public parse throws
SyntaxError on rejection while Blood returns None. Mixed throughput
includes this exception-cost difference. Do not average these workloads or
extrapolate their ratio to full Peggy/Wode parsing.

## Reproduce

Reuse pinned Blood 0.0.30, installed Clang/LLD, and Node. Optional Peggy
is a development-only reference; Bun is a separate optional host.

```sh
npm install --prefix /path/to/scratch/oracle --ignore-scripts --save-exact peggy@5.1.1
PEGGY_MODULE=/path/to/scratch/oracle/node_modules/peggy \
  python3 tools/peg-capture-bench/bench.py \
    --scratch /path/to/scratch/builds \
    --output /path/to/scratch/capture-result.json
# Append --bun /absolute/path/to/bun if an official installed Bun is available.
```

Use a writable `XDG_CACHE_HOME`, pinned compiler and configured Clang/LLD
paths. The benchmark source reuses the earlier recognition benchmark's
orchestration helpers (no modification of its historical receipt).
The script:

1. Recomputes the machine-readable corpus from the tracked Peggy oracle
   with the pinned compiler and checks byte-independent JSON equality.
2. Creates a scratch-only Blood workspace. Only the actual generated
   capture source, generator package/driver and benchmark templates are
   copied. No normal Wood packages or dependencies are added.
3. Builds the release generator and checks repeated emitted source against
   the checked-in generated file byte-for-byte.
4. Builds native and freestanding wasm32-unknown-unknown release kernels,
   runs exact value preflight, then calibrates batches and records
   in-process timings. The WASM module must have zero imports.

The timing method matches the recognition baseline: batch size doubles
(up to 65,536 rounds) toward 150 ms, 2 warmup batches, then 7 measured
batches per workload. Each sample is normalized by case count; reported
p50/p95 nearest rank are distributions of **batch-average ns/input**, not
individual-call latency percentiles or independent confidence intervals.
The native harness uses Blood monotonic Clock; Node/Bun uses its performance
clock. Native/guest kernels materialize and filter the input case vectors
once per measured batch, while JS prepares them before timing. This setup
is amortized, not subtracted. Exact expected result trees are materialized
only in preflight, not in the timed kernel.

The raw JSON receipt preserves all samples, host/compiler/runtime versions,
fixture and source hashes, separate generation/compilation/instantiation
measurements, artifact sizes, and approximate process RSS/HWM. Native
and WASM benchmark artifacts include fixture/checksum/preflight code,
not directly comparable to generated source bytes. JS warm generation
returns the executable parser; Blood generation process timing includes
launch/read/parse/check/emit. Release wall builds share existing compiler
cache; cold builds are not claimed. Bun is not reported unless actually
executed.

Source-fingerprint scope is the current bounded action-free capture
implementation. After full feature parity, rerun with actual equivalent
result/error behaviors, representative Wode workloads, long inputs,
actions and any class/streaming extensions that have been implemented.

## Measured capture baseline and independent repeat

See [raw receipt](baseline-linux-x86_64.json) for every sample, runtime
version, source fingerprint and artifact digest. First sequence was native,
Node JS, Node WASM, then Bun JS and Bun WASM; Bun was measured after the
initial run with the exact same binaries. The repeat reused those retained
binaries and reversed order to Bun JS/WASM, Node JS/WASM, native. Neither
run is discarded or averaged into a cherry-picked result.

The host was Linux x86_64, AMD EPYC 9V74, 9 reported/affinity CPUs,
approximately 9.7 GiB reported memory, Blood 0.0.30 (#b47e811c),
Clang/LLD 19.1.7, BLOOD_JOBS=2, Node 24.24.0 and official Bun 1.4.5
Linux x64. All ten process/guest preflights passed exact capture equality
and every timed batch passed the shared checksum (479,110 for accepted
corpus; 481,931 for mixed, per round).

| Runtime | Accepted p50 ns/input, first → repeat | Accepted p95 ns/input, first → repeat | Mixed p50 ns/input, first → repeat | Mixed p95 ns/input, first → repeat |
|---|---:|---:|---:|---:|
| Peggy/Node | 1,116 → 1,575 | 5,229 → 7,286 | 9,915 → 42,295 | 26,206 → 86,439 |
| Blood native | 1,332 → 1,155 | 4,009 → 1,769 | 1,198 → 946 | 4,120 → 1,490 |
| Blood WASM/Node | 860 → 1,959 | 2,792 → 4,883 | 2,062 → 1,048 | 8,127 → 1,533 |
| Peggy/Bun | 26,142 → 11,434 | 52,112 → 50,073 | 62,777 → 36,727 | 472,676 → 131,632 |
| Blood WASM/Bun | 2,356 → 1,163 | 3,457 → 2,284 | 3,486 → 1,601 | 4,417 → 4,110 |

On accepted-only cases, the observed native throughput was 0.751–0.866
million inputs/s; Peggy/Node 0.635–0.896M/s; WASM/Node 0.511–1.163M/s;
Peggy/Bun 0.038–0.087M/s; WASM/Bun 0.424–0.860M/s. These are ranges of
two run medians, not confidence intervals.

Native, Node JS and Node WASM change ordering between runs. **There is no
stable accepted-only speedup or native/WASM ranking in this shared-host
sample.** Peggy/Bun was slower on this fixture in both measured sequences,
but the size of the gap fluctuated substantially and does not establish a
general Bun-performance conclusion. Mixed comparisons remain affected by
the JS exception path; the accepted-only comparison is more comparable.
Do not reuse the recognition-only benchmark's much larger speed ratios
for capture performance.

Separate first-run measurements (different timing boundaries, as described):

| Measurement | Observed |
|---|---:|
| Peggy generation p50, Node / Bun | 39.94 / 44.82 ms |
| Blood generation process p50 | 30.03 ms |
| Blood generator release build | 16.12 s |
| Blood native capture benchmark release build | 15.51 s |
| Blood WASM capture benchmark release build | 140.03 s |
| WASM compile/instantiate, Node / Bun | 16.36 / 71.95 ms |
| Generated JS source | 47,887 bytes |
| Generated Blood source / gzip | 88,703 / 4,469 bytes |
| Native benchmark executable | 200,048 bytes |
| WASM benchmark module / gzip | 88,637 / 27,862 bytes |

Blood source includes both recognition-only and capture APIs; benchmark
binaries include independent expected values, preflight and timing/data
harness. The tested guest digest was
`108ce2574612e2bf8d0a9fb6a0d0f9ef54d14897edd8dbba44961c865857bd79`.
Its exported memory was 1,114,112 bytes before/after the first runtime
measurements. First-process peak RSS/HWM samples (KiB): native 944,
Node JS 90,340, Node WASM 46,712, Bun JS 75,632, Bun WASM 62,400.
These include host/harness startup and preflight; they are not parser
allocation profiles.

To repeat without rebuilding, use the retained build path printed by
`bench.py`, and the same pinned development Peggy installation:

```sh
PEGGY_MODULE=/path/to/scratch/oracle/node_modules/peggy \
  python3 tools/peg-capture-bench/repeat.py \
    --receipt /path/to/scratch/capture-result.json \
    --work /path/to/scratch/builds/wood-capture-bench.EXAMPLE \
    --bun /absolute/path/to/bun
```

The script verifies retained binary, corpus, grammar and host-script hashes
before adding another independently labeled sample set. A dedicated quiet
host, longer fixed batches and allocation profiling would be sensible
before drawing performance architecture conclusions.
