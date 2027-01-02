# Main45 profiling and isolated hook-only A/B

**Status: source-only design and preparation. None of the new profiling
or variant binaries have been compiled, executed or timed here.** The
previous Main45 raw receipt is unchanged. The separate candidate hook
implementation has passed its owner's native validation; this harness
still requires an exact benchmark preflight on both actual artifacts.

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
This A/B harness itself is source-prepared only until compiled execution.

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
