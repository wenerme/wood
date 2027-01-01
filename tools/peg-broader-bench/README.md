# Broader same-result PEG benchmarks: classes and static delimiters

This is another explicitly scoped baseline, not full Peggy/Wode parser
equivalence. It uses exact current Wood main
1a6e19ecfca34a60bc078dd603987e68307b1016 and the two independent
Peggy 5.1.1 value-oracle suites already checked in to that revision:

- **class**: 676 inputs/start pairs, 198 accepted, 478 rejected.
  Includes the original small value-capture cases plus classes, inverted
  and case-insensitive classes, Unicode versus unit matching, escaped
  characters, astral characters, and lone UTF-16 surrogates.
- **delimited**: 653 inputs/start pairs, 71 accepted, 582 rejected.
  Covers exact, bounded and unbounded static delimited repeats, greedy
  behavior, delimiter rollback, nullable body/delimiter cases, pluck,
  Unicode, labels, recursive references and long consuming repeats.

The class corpus has median 12 / maximum 17 UTF-16 input units.
The delimited corpus has median 11 / maximum 263 units (including its
long accepted-repeat cases). Accepted class values contain 429 Text
leaves (2,224 units) and 212 List nodes; accepted delimited values contain
461 Text leaves (856 units) and 136 List nodes. Inputs and result shapes
thus differ materially between suites; input/s is not byte/s.

These are the original reference suites (not new favorable inputs).
Class and delimited corpus data are deliberately separate; do not sum
them into a universal benchmark. Prior 132-case capture and 434-case
recognition baseline files remain unchanged.

## Method and limits

Node and Bun independently generate Peggy parsers from the exact trusted
action-free fixture with pinned Peggy 5.1.1, validate the AST subset
(including nested delimiter expressions), and compare every exact tagged
value against the machine-readable official oracle. The native and guest
Blood benchmark binaries call their existing reference oracle and resource
checks in the same package before timings. Therefore comparison covers
ordered nested arrays, original UTF-16 text including lone units,
Null, Undefined, error-vs-rejection distinction on Wood's resource path,
and accepted/rejected matches.

Timed operations construct and consume parse values; no JSON serialization,
string normalization or per-record WASM↔JS marshalling. Both implementations
compute the same additive structural checksum: text = 11 + unit count +
sum(unit); list = 17 + child count + recursive child sums; Null=23,
Undefined=29, rejection=31. Each batch verifies acceptance and aggregate
checksum; exact preflight is separate because checksum is not
collision-resistant. Blood retains its step, depth and input budgets,
while Peggy JS has different exception/error machinery. Rejected-only
runtime therefore measures exception construction in JS versus ordinary
None in Blood. Do not infer equal error handling costs or average it with
accepted runtime.

Three groups are reported independently for each suite:

- mixed, in the original corpus order;
- accepted-only, preserving relative order;
- rejected-only, preserving relative order.

The Blood kernel materializes/filter-selects inputs once per timed batch;
JS arrays are prepared before timing (amortized setup, not subtracted).
Native monotonic Clock and JS performance clocks are used; the freestanding
guest is timed using one batch export. Calibration doubles repeated
whole-corpus batches up to 65,536 rounds toward 150ms, requiring two
consecutive qualifying probes to reduce early calibration spikes, then two
warmup batches and seven measured batches. All raw samples are saved.
Latency is batch-normalized ns/input; p95 is nearest-rank over seven
batch samples, not per-request tail latency.

Two runs use the same artifacts and reverse both corpus and engine order:
first class then delimited, native → Node JS/WASM → Bun JS/WASM; second
delimited then class, Bun WASM/JS → Node WASM/JS → native. Builds finish
before either timed sequence. Hardware/compiler/runtime versions, artifact
fingerprints and raw sample distributions are recorded. This remains a
shared host, not an isolated CPU lab; order balancing reduces but does not
eliminate variability.

## Reproduce

Use Blood 0.0.30, configured Clang/LLD, Node and official installed Bun
(optional independently measured host). A pinned development-only Peggy
install is sufficient:

    npm install --prefix /path/to/scratch/oracle --ignore-scripts --save-exact peggy@5.1.1
    PEGGY_MODULE=/path/to/scratch/oracle/node_modules/peggy \
      python3 tools/peg-broader-bench/bench.py \
        --scratch /path/to/scratch/builds --output /path/to/scratch/receipts \
        --bun /absolute/path/to/bun

If main has evolved, use a disposable checkout of the pinned baseline rather
than altering an active checkout or silently changing expected fixture hashes.
Use a writable XDG_CACHE_HOME and pinned compiler. The script verifies
source SHA-256 and the exact current official oracle JSON, builds the
current generator and checks regeneration byte-for-byte, then builds both
native and freestanding wasm32-unknown-unknown release benchmark kernels in
isolated workspaces. No dependency is added to normal Blood development.
Set --suite class or --suite delimited for a single suite when diagnosing.
Omit --bun only when an official Bun executable is unavailable.

JS generation samples measure executable parser generation; Blood
generation process samples include launch/read/parse/check/emit. Release
build wall times are separate and shared compiler/package cache is not
claimed cold. Native/WASM binary metrics include data, preflight and timing
harness, and cannot be directly compared against generated JS source size.
Approximate process RSS/HWM includes startup, engine and preflight;
guest linear memory is reported where exported. Neither is an allocation
profile. Original recognition/capture benchmarks are historical receipts
with different grammar/corpus and must not be directly ratio-compared.

Full feature-equivalent Peggy/Wode performance remains outstanding,
particularly actions/semantic predicates, dynamic bounds/import usage,
equivalent diagnostics, real application grammar workloads and quiet-host
measurement.

## Measured class and static-delimited baselines

Raw first/reverse samples and all host/toolchain/source fingerprints:
[class](class-linux-x86_64.json) and
[delimited](delimited-linux-x86_64.json). Each file has two separate
passes and five runtime processes per pass. All 20 runtime-process
preflights and all timed aggregate checksums passed.

The shared host was Linux x86_64, AMD EPYC 9V74, 9 reported/affinity CPUs,
approximately 9.7 GiB memory, Blood 0.0.30 (#b47e811c), Debian Clang/LLD
19.1.7, BLOOD_JOBS=2, Node 24.24.0 and official Bun 1.4.5 Linux x64.
Both suite builds were completed before timings; no exclusive CPU
reservation was available. Other work was coordinated not to start a
large new compiler job during the timed window, but shared-host load
and runtime adaptation remain possible. Keep both measured orders.

### Class suite (676 cases: 198 accepted, 478 rejected)

Exact generated Blood source SHA-256:
9641151c1a8e2ab3b0deefd18bf1bc10ab2b3917a4d43ed00ccbe0c05cff6561.
Checksum per round mixed/accepted/rejected:
5,099,558 / 5,084,740 / 14,818.

P50 ns/input, first → reverse:

| Runtime | Accepted only | Rejected only | Mixed |
|---|---:|---:|---:|
| Blood native | 771 → 510 | 643 → 507 | 1,398 → 543 |
| Peggy / Node | 3,709 → 2,441 | 30,598 → 11,741 | 10,661 → 12,277 |
| Blood WASM / Node | 1,688 → 933 | 1,030 → 1,078 | 747 → 1,110 |
| Peggy / Bun | 22,617 → 21,734 | 34,226 → 19,655 | 12,010 → 14,776 |
| Blood WASM / Bun | 1,275 → 1,413 | 1,109 → 1,345 | 1,341 → 1,308 |

Accepted-only run medians imply throughput ranges (million inputs/s):
native 1.30–1.96, Peggy/Node 0.270–0.410, WASM/Node 0.592–1.072,
Peggy/Bun 0.044–0.046, WASM/Bun 0.708–0.784. These are two run
medians, not confidence intervals.

### Static-delimited suite (653 cases: 71 accepted, 582 rejected)

Exact generated Blood source SHA-256:
e8a8e500f3efe9507e7579f9d651a9f482b32e93b99c39b4db074c0b2227dd87.
Checksum per round mixed/accepted/rejected: 782,565 / 764,523 / 18,042.

P50 ns/input, first → reverse:

| Runtime | Accepted only | Rejected only | Mixed |
|---|---:|---:|---:|
| Blood native | 1,015 → 689 | 944 → 427 | 882 → 491 |
| Peggy / Node | 11,789 → 1,628 | 54,505 → 16,260 | 34,840 → 13,956 |
| Blood WASM / Node | 5,757 → 1,039 | 662 → 927 | 2,056 → 869 |
| Peggy / Bun | 9,458 → 10,358 | 15,019 → 13,733 | 22,870 → 12,929 |
| Blood WASM / Bun | 1,514 → 905 | 708 → 673 | 1,145 → 809 |

Accepted-only medians imply throughput ranges (million inputs/s):
native 0.986–1.45, Peggy/Node 0.085–0.614, WASM/Node 0.174–0.962,
Peggy/Bun 0.097–0.106, WASM/Bun 0.660–1.105.

**Interpretation:** Native accepted-only median was faster than Peggy/Node
in both passes of these two exact suites (class about 4.8x both passes;
delimited about 2.4–11.6x, much wider). This is a meaningful observation
for the tested scope, not a universal parser speedup. In the different
earlier 132-case value fixture the accepted-only ranking varied between
runs. The class/delimited group latencies also vary substantially between
orders; e.g. delimited Node accepted p50 changes from 11.8 to 1.6 us.
Reported p95 values and min/max ranges in the raw receipts show additional
spread. Bun JS was much slower than Node JS for the class accepted
fixture, but faster on the first delimited accepted pass and slower on
the reverse; no general JS-engine ranking follows. Rejected-only gaps
include JS SyntaxError creation versus typed None, and should not be
presented as an equal-diagnostics speedup.

### Separate generation/build/size observations

| Measurement | Class | Delimited |
|---|---:|---:|
| Blood generation process median | 23.26 ms | 84.64 ms |
| Peggy/Node warm generation medians (two passes) | 26.06 / 42.10 ms | 60.07 / 25.57 ms |
| Peggy/Bun warm generation medians (two passes) | 20.51 / 18.95 ms | 59.34 / 36.84 ms |
| Blood generator release build wall | 35.87 s | 16.22 s |
| Blood native benchmark release build wall | 55.30 s | 26.33 s |
| Blood WASM benchmark release build wall | 205.66 s | 36.51 s |
| Generated JS source bytes | 88,599 | 89,284 |
| Generated Blood source / gzip bytes | 140,708 / 6,370 | 135,767 / 5,936 |
| Native benchmark executable bytes | 437,296 | 425,328 |
| WASM benchmark module / gzip bytes | 391,154 / 98,700 | 373,625 / 99,648 |

Build order, varying system load and shared cache affect the large wall
time differences; do not rank compiler throughput by this table. Benchmark
artifacts also include expected-data preflights, fixture inputs and
checksum harness. Class and delimited guest digests are respectively
75888d2019b3a08f3f8f2bc20702f3f3919532db9469595b04971e87b9ba971d
and 189081567f416b8c02abde8c9a69fc212dff6096a11e7b93424a2d62337a54bb.

Sampled process peak RSS/HWM ranges over both passes (KiB):
class native 1,244, Node JS 136,388–138,508, Node WASM 49,472–49,732,
Bun JS 114,776–119,072, Bun WASM 59,900–61,464;
delimited native 1,300–1,304, Node JS 143,680–152,968,
Node WASM 49,432–49,632, Bun JS 112,760–119,604, Bun WASM
64,804–65,344. These are process-level measurements including preflight
and host runtimes. Node WASM exported linear memory grew from 1,114,112
to 1,179,648 bytes in both suites. Further isolated allocation and
quiet-host measurements, full-feature semantic parity, and real Wode
grammars remain necessary.
