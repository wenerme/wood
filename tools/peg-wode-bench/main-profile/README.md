# Main45 profiling and isolated hook-only A/B

**Status: A/B artifacts compiled and exact preflights and counterbalanced
measurements completed.** The previous Main45 raw receipt is unchanged.
Separate diagnostic phase/site instrumentation remains source-only until
its actual compiler and execution verification.

## Evidence, not allocation attribution

The measured long accepted group p50 was 320–405 µs Native vs 217–238 µs
Node Peggy. The selected Main grammar's generated recognizer calls capture
functions at 41 action sites: `recognize_with` is not pure syntax-only
recognition because scoped actions/predicates need semantic values.
`parse_capture_with` and `recognize_with` use different generated paths;
subtracting their timings does not isolate allocations.

See `static-controls.json`, reproduced by `static_inventory.py` using the
exact measured generated code, hooks, corpus, and named candidate snapshot.
It counts *source sites*, not executions. The 242 accepted base expected
results consist of 4,591 Capture nodes and 7,505 UTF-16 text units. The
long accepted controls have explicit flat top-level chain forms:

| Corpus index | Operands | Old same-op child-list clone sites executed in one successful flat fold (derived, not measured) | Prior child slots | Recursive nodes traversed by those copies |
|---|---:|---:|---:|---:|
| 289 | 18 | 16 | 152 | 2432 |
| 290 | 16 | 14 | 119 | 3451 |
| 294 | 18 | 16 | 152 | 5016 |

The old implementation calls `children.clone()` before each append once
an accumulated same-op chain exists. The arithmetic is the sum of the
prefix lengths 2..n-1 and independently captured subtree sizes. It
excludes speculative/backtracked recognition, nested chains, other clone
sites, implicit ownership costs and allocator calls. Do not apply these
counts to the late-rejected controls: their partial semantic paths may
execute differently. Candidate ownership rewrite removes the three
explicit clone sites in the old chain block, but dynamic work and elapsed
cost remain unmeasured.

## Source-only preparation and fair comparison

Use the retained actual Main45 benchmark scratch workspace, not a newly
rendered approximation. Its preflight SHA is pinned in `variant.py`;
source hashes are independently verified. The candidate must be the
verified Main fixture `hooks.blood` (same namespace), not the production
copy. Only the explicitly approved chain fold block between the helper
and `hook_case_when` may differ; all generated source, corpus, golden,
package, kernel and driver files must be identical. This is a deliberately
separate A/B experiment, never a bypass of the existing strict identical-
identity receipt comparator.

    python tools/peg-wode-bench/main-profile/variant.py prepare \
      --work /path/to/retained/main-bench-work \
      --candidate-hooks /path/to/verified/Main/hooks.blood \
      --out /path/to/fresh/variant-work --phases

`prepare` does not compile or time. It renders uninstrumented baseline and
candidate workspaces and optionally separate `phase-*` and `sites-*`
workspaces. `manifest.json` records all Blood source hashes and the sole
allowed difference. In a later compiler slot, set an isolated
`BLOOD_CACHE_DIR`, `TMPDIR`, `XDG_CACHE_HOME`, pinned `BLOOD_BIN`, Clang19,
LLD19 and `PEGGY_MODULE` for Peggy 5.1.1. Then:

    python tools/peg-wode-bench/main-profile/variant.py build \
      --out /path/to/variant-work --blood blood --bun bun

Build records toolchain identity, source manifest hash, both native and
WASM hashes, and exact artifact preflights in `build-preflight.json`.
If the baseline rebuild is interrupted or not needed, add
`--reuse-baseline-work /path/to/exact/retained/main-bench-work` to reuse
only the SHA-pinned historical baseline artifacts (or an already rebuilt
byte-identical artifact). The source tree and prior preflight hash must
match; baseline build time is recorded as null and the artifact
provenance as reused/existing. The candidate is always actually built.
All reused artifacts rerun the same exact preflight.
Both variants must verify all 301 benchmark inputs and nine group checksums
plus the prior wrapper/resource oracle; both WASM hosts must have zero
imports. Exact Node and Bun Peggy reference anchors must also pass.
A parity or source mismatch blocks the measurement. Once all other
compiler jobs have stopped, create an external quiet-window release file
and run:

    python tools/peg-wode-bench/main-profile/variant.py measure \
      --out /path/to/variant-work --bun bun --release-file /path/to/quiet-release

This uses the original unmodified timing kernels (nine groups, seven
samples, original calibration and warmup) and interleaves baseline,
candidate and the identical JS anchors. The second pass reverses the
entire sequence. Raw samples and every same-order baseline/candidate
ratio are retained. `receipt.partial.json` is NOT acceptance. Final
`receipt.json` is written after both passes. Compare accepted-only, actual
Wode goldens, realistic and long accepted/rejected rows by same order;
report volatile or reversed rankings, not only aggregate speedup.
Guest WASM kernel timing excludes host query transfer and JSON bridge.
The completed controlled A/B receipt is recorded below.

## Separate diagnostic phases (native)

In each `phase-baseline` and `phase-candidate` workspace, build
`wood.examples.peg_main_phase.main` with the pinned Release toolchain.
The executable checks exact corpus parity before sampling these APIs for
accepted-only, original Wode goldens, realistic, long accepted and late
rejected groups:

0. `recognize_with`: bool result, **semantic actions still run**.
1. `parse_capture_with`: construct capture, observe presence and drop.
2. Original capture + structural checksum.
3. Structural checksum on previously prepared captures, parsing outside
   the timed interval, including rejection sentinels.

Each group and phase checks the expected count or checksum; seven
samples follow calibration/warmup. These diagnostic phases use distinct
call/ownership paths, fixed within-process phase order, and a prebuilt
capture lifetime for phase 3. They are not additive isolated component
timings or a substitute for the counterbalanced A/B receipt. Compiler
optimization of presence-only output is possible. Counterbalance whole
baseline/candidate diagnostic processes, and avoid diagnosing a root cause
from a single subtraction.

## Scratch execution-site metering (no timer)

In each `sites-baseline` and `sites-candidate` workspace, build
`wood.examples.peg_main_sites.main` with the same pinned toolchain and run
it without timing. It requires exact original verification, then emits
one JSON row per group/input for both recognize and capture paths. These
scratch sources add local PegBudget counters (no ambient mutable globals,
new capabilities or FFI): charged calls/steps/max depth; recognizer and
capture expression entries; semantic hook calls; explicit generated
text/capture/label vector constructors and pushes; chain calls and tail
lengths. The baseline also counts explicitly cloned chain label/head/right
nodes and prior-child clone calls, slots and recursively traversed nodes;
only the candidate records previous-child moves and logical appends.
Other hook clones, compiler implicit copies, memory allocation and
allocator bytes are not counted. `profile_nodes` recursively walks values
before cloning and therefore perturbs execution. Never use the metered
artifact for timing. Evidence would be stronger if generated work counts
remain equal while chain clone counters decrease; exact output and
resource-limit behavior must remain unchanged. If acceptance or steps
change, investigate rather than claim an improvement.

The source transformation asserts each expected pinned insertion site
before rendering. `profile-source-manifest.json` records resulting hashes.
Compiler checking, counter execution and measurement remain the next
steps, not completed results. No instrumentation changes belong in the
production generated parser.

## Measured ownership-only A/B baseline

[Raw receipt](ownership-ab-linux-x86_64.json), [exact source manifest](ownership-ab-manifest.json)
and [actual build/preflight](ownership-ab-preflight.json). The offline
`python tools/peg-wode-bench/main-profile/check_receipt.py --self-test`
verifies all 1,008 raw samples, 54 same-order ratios, two exactly reversed
passes, source identity, preflight/runtime coverage and four negative
controls. The only source difference is the chain-fold hook block. Both
variants passed all 301 input captures, nine checksum groups, original
Main/QueryExpr/resource oracle in the actual native and zero-import guest
WASM artifacts. The baseline native rebuilt byte-identically; after its
WASM rebuild was interrupted, the SHA-identical previously measured WASM
artifact was reused and independently re-preflighted. Baseline build
wall time is null; candidate native/WASM actually built. This is not a
controlled compile-time comparison.

Pinned Blood 0.0.30, clang/LLD19.1.7, Node 24.24.0, Bun 1.4.5,
Peggy 5.1.1, Linux x86_64 AMD EPYC 9V74 (9 reported CPUs). Quiet window
UTC 2027-01-02 05:27:20–05:33:07, load averages 3.14/4.55/4.42 →
1.13/2.36/3.46, one runnable task at each boundary. Previous concurrent
compiler load was still decaying; no team compiler ran during timing.
Shared host, not exclusive physical hardware. Candidate Native artifact
865,856 bytes, WASM 891,190 bytes (baseline 859,712 / 884,023 bytes); both
include the benchmark corpus and verification, not simply the parser.

p50 microseconds/input, baseline → candidate in each order. Columns show
forward / reverse separately; the factors are same-order baseline divided
by candidate (greater than one favors the change).

| Workload | Native forward / reverse (factor) | Node WASM forward / reverse (factor) | Bun WASM forward / reverse (factor) |
|---|---|---|---|
| Mixed 283 | 13.542→9.585 (1.41x) / 12.949→13.407 (0.97x) | 58.988→28.180 (2.09x) / 37.839→23.529 (1.61x) | 44.707→21.052 (2.12x) / 43.192→25.504 (1.69x) |
| Accepted 242 | 19.079→8.944 (2.13x) / 16.551→10.746 (1.54x) | 47.455→38.113 (1.25x) / 42.968→23.952 (1.79x) | 44.798→30.934 (1.45x) / 48.230→27.127 (1.78x) |
| Rejected 41 | 7.715→7.241 (1.07x) / 10.583→6.303 (1.68x) | 27.303→17.032 (1.60x) / 22.956→18.323 (1.25x) | 20.419→17.130 (1.19x) / 22.178→15.459 (1.43x) |
| Short 94 | 8.518→5.705 (1.49x) / 9.821→7.251 (1.35x) | 25.323→14.842 (1.71x) / 25.700→21.027 (1.22x) | 32.798→16.688 (1.97x) / 24.962→17.305 (1.44x) |
| Long base 189 | 15.511→8.533 (1.82x) / 17.296→12.828 (1.35x) | 52.609→30.235 (1.74x) / 49.705→32.502 (1.53x) | 41.547→29.389 (1.41x) / 50.872→33.522 (1.52x) |
| Wode goldens 48 | 16.942→9.799 (1.73x) / 18.472→8.772 (2.11x) | 40.694→24.704 (1.65x) / 44.587→24.349 (1.83x) | 45.932→30.148 (1.52x) / 41.560→30.549 (1.36x) |
| Realistic Main 6 | 64.692→41.967 (1.54x) / 48.308→37.356 (1.29x) | 161.626→98.923 (1.63x) / 165.329→114.107 (1.45x) | 166.401→98.622 (1.69x) / 145.680→108.480 (1.34x) |
| Long accepted 6 | 387.304→173.259 (2.24x) / 441.332→172.877 (2.55x) | 1105.340→875.947 (1.26x) / 989.756→434.210 (2.28x) | 982.571→540.349 (1.82x) / 754.071→384.970 (1.96x) |
| Late rejected 6 | 385.496→213.554 (1.81x) / 469.720→178.632 (2.63x) | 1736.094→486.888 (3.57x) / 949.254→461.408 (2.06x) | 869.148→509.198 (1.71x) / 806.546→544.099 (1.48x) |

Independent Peggy anchors in the same timing passes (p50 µs/input,
forward → reverse):

| Workload | Node Peggy | Bun Peggy |
|---|---:|---:|
| Mixed | 35.932→29.534 | 64.282→37.527 |
| Accepted | 22.891→16.084 | 32.691→31.867 |
| Rejected | 76.293→83.053 | 107.541→47.102 |
| Short | 24.918→21.143 | 36.977→39.388 |
| Long base | 25.014→31.734 | 44.216→38.812 |
| Wode goldens | 21.927→30.830 | 21.862→35.199 |
| Realistic Main | 67.497→55.352 | 61.431→76.902 |
| Long accepted | 226.218→267.093 | 428.629→463.271 |
| Late rejected | 372.803→196.145 | 275.960→429.541 |

The ownership change improves Native long accepted workload in both
orders (2.24x–2.55x) and accepted-only (1.54x–2.13x), but mixed Native
reverses from a 1.41x improvement to a slight 0.97x regression. JS anchor
variation also shows noise. In this same window, candidate Native is
1.31x/1.54x faster than Node Peggy on the long accepted controls, reversing
the previous unoptimized ranking; candidate Native also beats Node on
accepted-only (2.56x/1.50x) and realistic Main (1.61x/1.48x). Candidate
Node/Bun WASM generally improves over its old counterpart, but remains
slower than Native, and Node WASM long accepted remains slower than Node
Peggy. Rejection paths use JS exceptions versus Blood None and cannot
be directly equated. This is workload-specific batch parse and normalized
capture-plus-checksum throughput, not a general compiler/PEG/browser
speedup or a typed AST benchmark. The measured isolated change supports
further investigation of chain cloning/ownership; it does not establish
allocator counts or exact root-cause attribution, which require the
separate diagnostic instrumentation.
