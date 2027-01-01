# PEG reference-driven recognition benchmark

This is an **initial action-free recognition baseline**, not a complete
Peggy-vs-Wood parser benchmark. The corpus is the existing independently
checked official Peggy 5.1.1 oracle: 434 input/start-rule pairs, 30 accepted
and 404 rejected. UTF-16 units and explicit/default start names are identical.
The generated Blood recognizer verifies typed outcomes (including detecting
unexpected resource errors) against the oracle before recording any sample.
The JS runtime similarly checks every result.

Two workload groups are measured separately:

- Mixed: all 434 pairs, in the exact tracked order.
- Accepted only: the same 30 accepting cases, preserving their order.

They are intentionally different workloads; never average them into a single
speedup. In particular, Peggy's public parse API constructs successful
parse values and throws SyntaxError on rejection, whereas the current Blood
recognizer returns a typed boolean and does not construct Peggy result arrays
or equivalent diagnostics. Peggy uses its default uncached parser; Blood
uses its bounded, non-memoized recognizer (step/depth/input admission costs
remain active; Peggy has no equivalent custom budget). No captures, actions, character
classes, Wode grammar coverage, full parser diagnostics, or unequal feature
extensions are inferred from this benchmark.

## Reproduce

Use the repository pinned Peggy 5.1.1 via the root development workspace (just dev-bootstrap), or install it into an isolated tooling location; no JS/Python dependency is introduced to the generated runtime.
Use installed pinned Blood 0.0.30, Clang/LLD, and Node; Bun is optional.

```sh
just dev-bootstrap
PEGGY_MODULE="$PWD/node_modules/peggy" \
  python3 tools/peg-bench/bench.py \
    --scratch /path/to/scratch/builds \
    --output /path/to/scratch/result.json
# add --bun /path/to/bun to measure Bun separately (not a Node substitute)
```

Use a writable `XDG_CACHE_HOME` outside the repository, a verified installed
toolchain, and appropriate Clang/LLD paths if necessary. The script checks
the exact official oracle output against `corpus.json`; changed input,
allowed starts or fixture require reviewed regeneration. It creates a fresh
scratch workspace. The actual Blood generator is compiled and must reproduce
the checked-in generated source byte-for-byte before benchmarking. A pure
kernel and native timing harness are materialized from the tracked templates,
not added as runtime packages to Wood. No network requests or host-code
execution from grammar input occur; only the tracked action-free grammar is
passed to the pinned trusted Peggy compiler.

The JSON report contains raw samples and derived results:

- In-process calibration doubles repeated whole-corpus batches up to 65,536
  rounds toward 150 ms, followed by 2 warmup batches and 7 measured batches.
- Native uses the Blood monotonic Clock service; Node and optional Bun use
  their own performance clock. WASM times a shared batch export with input
  data inside the guest (not per-record JS↔WASM marshaling). The Blood
  kernel materializes/filter-selects the corpus once per measured batch;
  JS prepares its arrays before timing. Batch setup is amortized, not
  separately subtracted.
- Each sample verifies the accepted count and every case's expected bool.
- Latency is **batch-normalized ns/input**, p50/p95 nearest-rank across 7
  samples, not individual-request tail-latency or confidence intervals.
- JS generation samples measure warm `peggy.generate` returning executable
  parser. Blood generation samples measure process launch, grammar
  read/parse/check/emit together. Compile wall times are separate
  `--release` builds and reuse an existing compiler/package cache; they are
  not cold-build claims. Freestanding target is wasm32-unknown-unknown.
- Generated JS/Blood source bytes and gzip sizes exclude host runtime;
  native/WASM benchmark artifacts include the corpus, runtime and harness.
  Size metrics are not directly interchangeable with JS source size.
- Wasm module instantiation is reported separately; the module has zero
  imports. Peak RSS is approximate sampled process-level RSS/HWM, and the
  JS process figures include engine, generation, corpus and harness.
  WASM linear memory bytes are reported where exported. Not isolated
  allocation profiles.
- CPU model, platform, reported logical/affinity CPUs, memory, compiler
  versions, runtime versions, fixtures' hashes and build flags are recorded.
  Shared-host variability and adaptive batch counts are visible, not hidden.

After full equivalent PEG functionality exists, rerun with the same feature
set, captures/values, error behavior, grammar and real Wode fixture workload.
The full comparison remains outstanding.

## Initial measured baseline (historical bounded recognizer)

See [raw receipt](baseline-linux-x86_64.json) for all seven samples per cell
and exact hashes. The tested generated source SHA-256 is
`d83af8583ba675f65e3d86fe8caeeee61e705f52759e1ec95e05861041d160f6`.
The initial host was Linux x86_64, AMD EPYC 9V74 (9 reported/affinity CPUs,
approximately 9.7 GiB memory), Blood 0.0.30 (#b47e811c), Debian Clang/LLD
19.1.7, Node 24.24.0, BLOOD_JOBS=2. Bun was not installed or measured.

| Runtime | Mixed p50 ns/input (M input/s) | Mixed p95 ns/input | Accepted p50 ns/input (M input/s) | Accepted p95 ns/input |
|---|---:|---:|---:|---:|
| Peggy 5.1.1 on Node | 13,561.6 (0.074) | 26,104.5 | 847.0 (1.18) | 3,627.1 |
| Blood native | 82.2 (12.16) | 111.1 | 90.1 (11.10) | 205.5 |
| Blood WASM on Node | 301.3 (3.32) | 547.1 | 300.8 (3.32) | 374.1 |

The large mixed result difference includes JS SyntaxError construction on
404/434 records and is **not** an equivalent-parser speedup. Even accepted
cases differ in returned data. Sample spread on the shared host is visible
in the raw receipt; do not treat one run as a general performance ranking.

| Separate measurement | Observed |
|---|---:|
| Peggy warm generation p50 | 10.96 ms |
| Blood generation process p50 | 4.41 ms |
| Blood generator release build wall | 5.40 s |
| Blood native benchmark release build wall | 36.49 s |
| Blood WASM benchmark release build wall | 81.17 s |
| Node WASM compile/instantiate | 2.92 ms |
| Generated JS source / gzip | 26,020 / 4,416 bytes |
| Generated Blood source / gzip | 22,596 / 1,750 bytes |
| Native benchmark executable | 179,696 bytes |
| WASM benchmark module / gzip | 77,737 / 23,133 bytes |

Sampled process peak RSS/HWM: native 976 KiB; Node/Peggy 72,928 KiB;
Node/WASM 44,280 KiB. WASM exported linear memory grew from 1,114,112
to 1,179,648 bytes. These are process-level and guest-memory observations,
not isolated parser allocation costs. A single build/sample run with shared
warm package cache is not a cold-compile result.

The benchmark remains a repeatable baseline to rerun after syntax, capture
semantics, error handling and resource policies are equivalent. Add larger
and representative Wode grammars, long valid/invalid inputs, adversarial
but bounded backtracking, heap allocation measurements, and Bun host tests
at that stage. Do not extrapolate today's small grammar results.
