# JSON Schema batch property authoring benchmark

Optional development benchmark; native only. Compares the previous
sequential calls to Schema.with_property with Schema.with_properties
using actual compiler-derived consumer schemas and equivalent updates:

- Search request (query/limit/offset).
- Search result item (seven typed known-field updates).
- Service-window input (three numeric bound refinements).
- woctl retry config (two numeric bound refinements).

Before timing, both variants must encode identically to the published
schema obtained by invoking the actual consumer's pure metadata builder.
Each measured repetition clones the same original Schema and change
vector, applies edits, encodes the resulting JSON, and hashes **every**
output byte using the same wrapping checksum. Checksums must match the
per-round expected one across every sample. This measures edit+encode
and checksum, not isolated mutation, parser performance, latency of
service invocation or end-to-end tool/API output. Preparation (compiler
derive, constructing update schemas, actual consumer metadata builder)
is outside the timing window, and common encoding/checksum overhead
is included in both variants.

Each workload calibrates equal rounds for both modes toward 150 ms
(cap 131,072 rounds), performs two warmup pairs then seven measured
alternating sequential/batch and batch/sequential pairs. Per-workload
medians and all raw samples are retained; no global speedup aggregate.

Pinned Blood std/perf.blood blob ff8df75d0a092d167d00116004cf59cb1e1384a5
provides monotonic native now_ns and thread-local heap_allocs, heap_bytes,
buffer_copies counters. Delimit the same kernel for all quantities.
These counters record Blood-accounted allocation events and cumulative
allocated bytes/copy operations in the current thread; they are not
RSS, retained memory, allocator-resident bytes or all system allocations.
No estimate of actual copied bytes or allocator overhead. Native release
single-threaded test; no WASM performance claim.

## Reproduce

Have the pinned Blood 0.0.30, Clang/LLD toolchain and Python (summary
script only). Make a fresh writable scratch checkout of the integrated
revision. The development tool is outside normal workspace discovery;
copy its two Blood source files into an examples directory first:

    git archive HEAD | tar -x -C /path/to/scratch
    mkdir -p /path/to/scratch/examples/jsonschema-batch-bench
    cp tools/jsonschema-batch-bench/{main,package}.blood /path/to/scratch/examples/jsonschema-batch-bench/
    cd /path/to/scratch
    BLOOD_JOBS=1 blood build wood.tools.jsonschema_batch_bench.proof --release -o target/jsonschema-batch-proof
    target/jsonschema-batch-proof
    BLOOD_JOBS=1 blood build wood.tools.jsonschema_batch_bench.main --release -o target/jsonschema-batch-bench
    target/jsonschema-batch-bench > result.jsonl
    python tools/jsonschema-batch-bench/summarize.py result.jsonl

Use an external writable XDG_CACHE_HOME and the installed pinned compiler.
Run on an otherwise idle machine to minimize contention; record host,
toolchain and any competing tasks. Source provenance for production API
choices is the child-access and batch-properties evidence notes.

## Quiet-window native release result

See [host and hashes](receipts/host.txt), [56 raw paired measurements](receipts/result.jsonl)
and [validated medians](receipts/summary.json). On Linux x86_64 AMD EPYC
9V74, Blood 0.0.30 #b47e811c, Clang 19.1.7, one benchmark process
with other project compiler tasks stopped during timing. Same executable
SHA256 24169b2e5b7bc7501f4ad76a10660695a6ff1b43d987d3ff2b443163f025a766.
Exact base 6f11a66 + independently verified child-access and batch-property
overlays. Release proof exited 0; scoped check/lint0. All four exact
published schema bytes and all measured rolling checksums matched.
No guarantee of a dedicated bare-metal host.

| Workload | Changes | Median µs sequential → batch | Time ratio | Blood allocs/op sequential → batch | Blood bytes/op sequential → batch | Buffer copies/op sequential → batch |
|---|---:|---:|---:|---:|---:|---:|
| Search request | 3 | 7.442 → 4.277 | 1.74x | 178 → 77 | 21,585 → 9,745 | 42 → 26 |
| Search result item | 7 | 23.202 → 6.593 | 3.52x | 603 → 154 | 68,617 → 18,161 | 112 → 40 |
| Service-window input | 3 | 7.728 → 3.877 | 1.99x | 178 → 77 | 21,742 → 9,694 | 42 → 26 |
| Retry config | 2 | 4.718 → 3.233 | 1.46x | 97 → 61 | 11,656 → 7,448 | 26 → 20 |

All seven allocation-count, cumulative-byte and buffer-copy per-operation
measurements are identical within each workload/mode. The result-item
case improves the most, consistent with replacing more whole-schema edits.
This is a real local measured gain for these four particular edit+encode
workloads, not a general application speedup, a prediction for very large
schemas, an allocation lifetime/RSS measurement or a WASM claim. The
benchmark does not quantify compiler time or memory used by source
generation. Retain raw samples rather than derive statistical precision
from only seven paired batches.
