# Typed Search host round-trip benchmark

Optional development measurement for the production typed Main grammar
through the existing freestanding query bridge. It is **not** the archived
full-rule parser kernel benchmark, Wode `parseSearch`, general MiniQuery,
a browser timing receipt, or a test of malformed strict subrule rejection.

## Scope and parity

Exact immutable corpus SHA256
`aea817a131e2f0238ad82abd78f9b1002123f6e2867410bf310e7f8c023130a2`.
The 512 accepted Main cases comprise 506 baseline and 6 realistic
extensions. 75 independent upstream golden expectations are part of the
baseline, not extra. Four overlapping groups are reported separately.

Modes are fresh caller buffers per query, reused fixed buffers, and
Peggy 5.1.1 in-process Main parsing followed by the **same tagged normalized
host value**. Reuse does not imply a new instance per query: each mode owns
one initialized module/instance, with four fresh allocations per query
or four allocations for the workspace's entire lifetime. Both WASM modes
use the unchanged shared host adapter with 64 KiB output capacity.

The reviewed grammar and initializer SHA256 pins and exact copied oracle
reference functions are validated before running. The copied functions
are static, source checked, and never loaded with dynamic eval from a
caller-supplied grammar. Peggy uses the existing strict normalization
checks on every query, while Blood constructs typed Query then encodes it.
This compares those concrete full-result transactions, **not raw parser
speed or identical internal validation/resource budgets**. The prior
bridge acceptance must pass separately, including raw UTF-16, limits,
malformed ABI and cleanup. No real credentials or external requests.

## Reproduce

Build the typed bridge in a clean Wood checkout with the pinned compiler:

```sh
blood --version
blood build wood.examples.search_query_browser.run --release --emit cdylib --target wasm32-unknown-unknown --offline -o target/search-query.wasm
sha256sum target/search-query.wasm
# Peggy 5.1.1 is a development-only dependency; use existing pinned installation.
export PEGGY_MODULE=/path/to/pinned/peggy
python3 tools/search-host-bench/run.py --node node --bun bun \
  --wasm target/search-query.wasm --wasm-sha256 <verified-sha256> \
  --out /tmp/search-host-preflight.json --preflight-only
```

Only after exact preflight succeeds, switch to `--measure` with a **new**
receipt path. Run when no concurrent compiler/build jobs are active.
Do not overwrite historical receipts. The runner starts separate Node
and Bun processes for each mode, forward then reverse order (12 total
processes). It rejects changed corpus/source/guest/checksum/version and
retains complete raw samples, setup cost, source digests, host/runtime
metadata, and WASM allocations, copied bytes, memory high-water and
close state. The binary hash is explicit; the current source digests
are not a build attestation. Preserve actual compiler version and build
receipt alongside benchmark result.

Each mode preflights exact output for all 512 cases before timing;
all timed queries consume the full tagged value with the same structural
checksum. The clock covers query calls (input UTF16 copy, WASM parse and
typed projection, guest encoding, output copy, JSON decode, allocation
and fresh frees), plus the identical checksum consumer. Peggy's clock
covers parse, strict normalization, tagged projection and checksum. Setup,
corpus loading, fixture hashing, parser generation, module instantiation,
workspace setup/close, full deep equality, and file I/O are outside the
query clock. Warmup and adaptive calibration target 100 ms, then two
warmups and seven raw samples per group; min/p50/max are computed in
microseconds/query without combining different groups or orders. Reused
workspace close is excluded from its per-query latency but verified
afterward. This is a warm batch benchmark, not cold click latency.

The portable `loop.mjs` is usable unchanged inside an authorized browser
renderer. Browser execution should time the same loop and data, excluding
Playwright IPC, fetch, DOM and compilation. Browser/Node/Bun results should
be compared on the same physical runner and controlled order, rather than
contrasting unrelated CI machines. This harness does not launch Chromium
and does not claim browser latency before actual browser acceptance.

## Initial Linux x86_64 receipt

Recorded in `search-host-linux-x86_64.json` (SHA256
`c8cffb8e48451937feaa35ad7c77f24c75331416586a6467be0819513c79978c`).
Blood 0.0.30 #b47e811c and Clang/LLD 19.1.7 built the verified freestanding
release artifact (225739 bytes, SHA256
`2a73d1e48ca09a889647a541b791dfe66bd48d027ec84fdb3ddfcbac229c4ce1`).
Node 24.24.0, Bun 1.4.5 and Peggy 5.1.1; AMD EPYC 9V74, 9 CPUs reported.
The 2027-01-01 22:16:41–22:18:41 UTC run used an observed no-concurrent-team-
compiler window; this shared host was not exclusively reserved. Load
averages at start 1.91/4.01/3.94, end 1.26/3.11/3.61. All 12 processes
independently verified the same 512 shapes before 336 raw samples.

Warm p50 microseconds/query, forward → reverse process order:

| Runtime/mode | All 512 | Base 506 | Upstream 75 | Realistic 6 |
|---|---:|---:|---:|---:|
| Node Peggy | 39.625 → 66.932 | 16.422 → 19.348 | 17.008 → 18.417 | 266.723 → 215.356 |
| Node fresh WASM | 67.874 → 40.956 | 45.232 → 22.604 | 41.026 → 24.992 | 630.388 → 547.147 |
| Node reused WASM | 32.399 → 27.850 | 27.734 → 27.386 | 21.903 → 34.750 | 410.600 → 446.916 |
| Bun Peggy | 32.057 → 37.657 | 19.455 → 47.916 | 25.736 → 40.257 | 404.255 → 335.770 |
| Bun fresh WASM | 28.772 → 23.213 | 31.688 → 23.770 | 33.393 → 21.706 | 302.954 → 325.273 |
| Bun reused WASM | 25.704 → 26.963 | 25.360 → 23.014 | 19.392 → 26.120 | 341.740 → 280.826 |

Setup (separate from query time) ranges across the two observations:
Node Peggy 270.925–336.582 ms, Node fresh WASM 4.728–13.136 ms, Node
reused WASM 5.635–6.185 ms; Bun Peggy 221.948–245.232 ms, Bun fresh WASM
15.769–26.105 ms, Bun reused WASM 14.408–14.553 ms. Setup is one
observation per process, not a startup distribution, and Peggy includes
runtime generation (a pre-generated JS parser is a different mode).
Fresh mode performs 4 allocations/frees per query; each reusable mode
allocated/freed exactly 4 buffers total. All ended with zero live
allocations; guest memory high-water 1245184 bytes fresh, 1441792 reused.

The aggregate Node reused mode was lower than both Node alternatives in
both orders, but **Node direct Peggy was lower on the base and realistic
groups in both orders**. Both Bun WASM modes were lower than direct
Peggy on the aggregate in both orders, yet the fresh/reused ordering
reversed. Per-group sample ranges overlap and shared-host variability
is substantial (e.g. first Node Peggy all-group min/max
25.382–126.301 μs). These results do not justify a universal speed ratio,
a default switch to reused buffers solely for latency, or a comparison
with the archived parser-only kernel. The deterministic allocation
reduction is separately verified; output encoding and transfer remain
part of the measured concrete API. This receipt contains no browser
timing data.
