# Wode rule-family benchmarks

A separate reference-driven baseline at Wood commit
`c70c35a542c1967ff33cc2b97375acc60fe3a186`, using the actual tracked
generated rule-family packages and their independently verified Peggy 5.1.1
oracles. Existing recognition, synthetic capture/class/delimited, and browser
one-query baselines are not changed.

## Provenance and scope

All three originate in Wode commit
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`,
`packages/wener-miniquery/src/search/parser.peggy`, Git blob
`ad98422e766e9fae8dcd589e9b2273ba47781c51`. All three tracked
`verify-origin.mjs` scripts independently passed against
`git show <commit>:<path>` from the pinned upstream checkout.

- String: exact 719-byte closure with five start rules, 475 cases
  (283 accepted, 192 rejected); raw UTF-16 units including lone surrogates,
  escapes and unfinished-string rule behavior.
- Logic: 184 cases (57 accepted, 127 rejected), exact OrExpr/AndExpr and
  whitespace rules with intentionally reduced dependency rules and additional
  local pluck test starts. Peggy results with logical objects normalized to
  `["logical",operator,children]`, preserving structure and order.
- Boundary: 216 cases (94 accepted, 122 rejected), exact Item/GroupItem
  predicate slices and Wode's original closed(e) helper with reduced
  keyword/parentheses dependency rules. Peggy objects normalized to
  `[type,value]` and nested lists retained.

This is a rule-family performance baseline, not a parser for all MiniQuery
expressions, Wode application latency, arbitrary user actions, or a browser
host bridge. See each family's own README for exact reduction scope.
The Peggy host verifies hardcoded SHA256 of each trusted tracked fixture and
the boundary reference initializer **before** invoking Peggy code generation.
The AST admission and pinned fixture reference restrictions remain intact.
No external or user-submitted grammar code is executed. Corpus export also
verifies exact unchanged canonical expected.blood before producing tagged
JSON, with explicit number, text-unit, list, null and undefined representation.

The string benchmark additionally includes 18 benchmark-only instances of
the exact first string rule, 6 accepted and 12 late rejects, lengths 25–515
UTF-16 units using plain and repeated escaped bodies; rejected variants omit
the closing quote or append junk. These are independent Peggy expected values,
not part of the original 475-case oracle. Native and WASM benchmarks verify
every added exact capture and admission before timing.

## Reproduce

Node and official Bun, Peggy 5.1.1, Blood 0.0.30 and clang/LLD19.1.7 are
development prerequisites. Use an explicit scratch area and tool/cache
paths. Normal Blood library use does not depend on Node or Bun.

```sh
export PEGGY_MODULE=/absolute/path/to/node_modules/peggy
export BLOOD_BIN=/absolute/path/to/blood
for suite in string logic boundary; do
  node "tools/peg-wode-$suite/oracle.cjs" --corpus > "tools/peg-wode-bench/$suite-corpus.json"
done
python tools/peg-wode-bench/bench.py --blood "$BLOOD_BIN" \
  --bun /absolute/path/to/bun --scratch /absolute/path/to/scratch \
  --output tools/peg-wode-bench
```

All corpus data is independently regenerated and compared before building.
The Blood generator receives the exact fixture plus NUL separator plus
tracked bindings, regenerates production source exactly in all nine runs.
The native and freestanding WASM benchmark kernels depend only on the exact
generated family package. Actual source/grammar/bindings/expected/harness and
artifact SHA256, release flags, build and generation elapsed wall times,
runtime version and host observations are saved as machine-readable receipts.

Before timing, the native and WASM kernels run the existing recursive
expected-value and resource-limit checks, plus exact extended-string results.
The JS host checks exact tagged normalized results for every tracked and
extension case. Each timed query checks accepted/rejected identity and
consumes the same recursive structural checksum rather than serializing;
normalization of native JS object results into equivalent lists is included
in the timed JS path, but strict structural assertions are preflight only.
Rejected JS parsing throws rich exceptions whereas Blood returns None;
rejected throughput is not a like-for-like error-diagnostic measurement.
Input construction, generation, module loading and instantiation are outside
timed query batches except Blood corpus selection/start-name construction
amortized over each batch. No host→guest per-query ABI crossing or JSON output
is included in WASM kernels.

Base groups: mixed, accepted, rejected, short-base, long-base. For string
short means <=3 code units; for logic/boundary <=8. Longer base cases are
still short real rule-family inputs, not a long-document workload. The two
extended string groups are separate from base groups. Exact group lengths
and counts are in receipts.

Each runtime calibrates until two consecutive probes reach 100ms, warms two
batches and retains seven measured samples per group. Two passes reverse
suite order and engine order using identical binaries. Reported p50/p95
nearest-rank are batch-throughput distributions, not individual-request tail
latencies; p95 equals the maximum of seven samples. Raw timing, counts,
artifact sizes, generation/build timings, sampled RSS (process-level only)
and WASM linear memory observations are preserved. Shared host activity can
materially change timings; avoid universal speedup claims.

## Measured results

All 30 runtime preflights and 1,190 timed samples completed (two passes;
five engines; 7 + 5 + 5 groups). Three native release executables and
freestanding WASM modules were built from byte-identical regenerated source.
All module import lists were empty. The WASM kernel lengths are 209,436
(string), 133,784 (logic), 140,052 (boundary) bytes; these include the
benchmark corpus and preflight routines, **not** minimal parser sizes.

Linux x86_64 shared AMD EPYC 9V74 host, Blood 0.0.30, clang/LLD 19.1.7,
Node 24.24.0 and Bun 1.4.5. Other compilation/test processes ran concurrently.
The following p50 values are microseconds per accepted input, first → reverse
pass; these are measured batch throughput and not latency guarantees.

| Rule family | Blood Native | Node Peggy | Node WASM | Bun Peggy | Bun WASM |
|---|---:|---:|---:|---:|---:|
| String 283 | 1.215 → 2.216 | 2.036 → 40.376 | 2.931 → 15.277 | 7.712 → 54.273 | 1.867 → 3.756 |
| Logic 57 | 1.532 → 21.279 | 15.632 → 2.995 | 10.211 → 6.222 | 44.271 → 5.303 | 12.499 → 4.174 |
| Boundary 94 | 1.345 → 1.265 | 5.435 → 9.067 | 2.409 → 3.804 | 45.154 → 8.016 | 4.905 → 4.658 |
| Extended string 6 | 35.406 → 55.548 | 58.415 → 55.776 | 51.517 → 352.372 | 109.175 → 737.888 | 69.775 → 64.528 |

Native was faster on accepted string/boundary in these two observed passes,
but accepted logic ranking reversed dramatically. Extended accepted string
native and Node Peggy were almost equal in reverse. The mixed/rejected groups
are preserved in full raw receipts, but exception-vs-None differences make
them unsuitable for claiming equivalent rich error handling or universal
speedup. There is no defensible overall speed ratio under this variance.
The practical evidence is exact portable behavior on actual upstream rule
families and a reproducible comparison harness. Full grammar/corpus and
controlled-host benchmarks are still required.

The recorded host source SHA256 reflects the actual timing code. Strict
normalization assertions were moved to preflight only while build processes
were already running, before any timed engine invocation; the initial
build-start host hash is retained separately in the receipts. Neither the
generated parser, held fixtures, corpus nor Blood timing kernels changed.

## Optional integrated Search subset (source admission prepared; no timings)

The explicit suite `wode-search-full` references the existing
`tools/peg-wode-search-full` fixture directory name. Despite that name,
its semantic scope is **reduced Search**, not full MiniQuery or full
parseSearch. The only grammar reduction is `ComparisonExpr = KeywordExpr`;
field comparisons, ranges, dates, numbers and mentions therefore do not
produce their actual comparison ASTs. The real Main, Item, boolean, keyword,
quoted string, grouping and comment grammar slices are unchanged, with
trusted native semantic hooks. The parseSearch wrapper, null/undefined
input behavior and extreme nesting wrapper fallback are outside scope.
See that fixture README and origin manifest.

The source-only gate is separate from the historical timed default
(`--suite all` continues to select string/logic/boundary only):

```sh
export PEGGY_MODULE=/absolute/path/to/node_modules/peggy
# Regenerate the tagged corpus from the same reviewed reference and exact
# tracked expected.blood; this does not compile or time Blood.
node tools/peg-wode-search-full/oracle.cjs --corpus > \
  tools/peg-wode-bench/search-full-corpus.json
python tools/peg-wode-bench/bench.py --suite wode-search-full --verify-inputs
```

Admission verifies immutable SHA256 of the grammar, reference-only
initializer, bindings, normalized Wode test goldens, origin, exact generated
parser, expected cases, native hooks, oracle sources and corpus *before*
executing trusted reference action code. The independent pinned Wode
source blob and test blob are verifiable with the existing
`tools/peg-wode-search-full/verify-origin.mjs`. No arbitrary grammar code
is accepted. The JS host checks exact normalized recursive captures,
including optional keyword flags, comments, grouping and logical
child order, against the same tagged corpus. Its timed path retains
normalization work but excludes strict structural assertions after
preflight. Native and WASM future benchmark preflights will run the
generated parser's existing exact oracle, resource checks and complete
65,536-code-unit trim contract.

Actual source-only evidence:

| Group | Cases | Structural checksum per round |
|---|---:|---:|
| Mixed | 607 | 3208539 |
| Accepted | 454 | 3203796 |
| Rejected | 153 | 4743 |
| Short base (<=8 UTF-16 units) | 446 | 2030630 |
| Long base (>8 units) | 161 | 1177909 |
| Main public start | 260 | 1947583 |
| Selected upstream goldens | 30 | 67577 |

The 30 selected string-only upstream test expectations are **included in**
607 distinct input/start cases, not an additional 30 inputs. All 260 Main
inputs are accepted by this lenient reduced grammar, so there is no
duplicate MainAccepted timing group. Golden indices retain original test
provenance, while timed subset traversal uses the canonical corpus order
in both JavaScript and Blood. Lower-rule rejections are not evidence that
the public Main wrapper rejects the same inputs.

When explicitly authorized for timing, run the existing harness with
`--suite wode-search-full --scratch ... --output ... --blood ... --bun ...`.
The receipt will record actual integrated Wood Git revision, dirty state,
full PEG package source digest, generated kernel and immutable fixture
pins; it will use the existing reverse-order runtime protocol and a
distinct reduced-Search scope. **No Native/WASM benchmark build, throughput,
or size measurement is claimed by this source-only preparation.**

Before timing *full* ComparisonExpr/Search, require a separate scope and
benchmark suite, real field-comparison grammar without the replacement,
reviewed typed/native semantic handling for nonempty inherited modifier
prefixes and value/range/date/number/mention ASTs, independently pinned
actual Wode comparison goldens, and exact normalized capture verification
in all selected runtime targets. If measuring the parseSearch wrapper,
also establish its null/undefined and extreme-nesting policy equivalence;
otherwise label it grammar-only. Do not overwrite or compare unlike
reduced/full corpus receipts as a performance improvement.

## Optional exact Wode Search rule closure

The distinct opt-in suite `wode-search-grammar` uses all 5,991 bytes of
the exact pinned Search rule section ([2185,8176) in
`parser.peggy` at Wode commit 52f5cf44...), not the reduced Search
fixture above. The original reference initializer is SHA-pinned and
trusted reference-only; Blood executes native semantic hooks, never
arbitrary grammar JavaScript. The exact grammar now includes field
comparison, mention, range, interval, date/date-time, number and other
original value rules. This is still the **Search grammar**, not the
Wode parseSearch wrapper (including null/undefined input and extreme
nesting fallback), formatting/optimization, or the wider MiniQuery
dialect. See `tools/peg-wode-search-grammar/README.md` for exact scope.

Finite JS Number values normalize to a tagged list of four unsigned
16-bit IEEE-754 words in big-endian bit order, not approximate decimal
equality. Negative zero, subnormals, round-to-even, nonfinite original
text, comparison flags, absent literal format and explicit range
undefined endpoints are preserved. Independent reference normalization
is checked against every tagged recursive value before timing.

The 1,256 canonical cases include 75 unique upstream string-only test
expectations (not 1,256 + 75). A separate benchmark-only extension
contains six realistic Main queries (47–826 UTF-16 code units), six
long strict number/string accepts (34–518 units), and six strict
late-rejects (35–519 units). These are not new canonical oracle cases.
Main is lenient: all 506 selected canonical Main inputs are accepted.
Long late rejections use strict starts intentionally; they do not imply
Main would reject the same input. The 18 extension cases must pass
independent exact Native/WASM verification before a benchmark can
proceed, not merely a JS admission check.

| Group | Cases | Structural checksum per round |
|---|---:|---:|
| Mixed canonical | 1256 | 12958540 |
| Accepted canonical | 1050 | 12952154 |
| Rejected canonical | 206 | 6386 |
| Short canonical (<=8 units) | 858 | 7785883 |
| Long canonical (>8 units) | 398 | 5172657 |
| Main public start | 506 | 6022512 |
| Selected upstream goldens | 75 | 529853 |
| Realistic Main extension | 6 | 1318052 |
| Long accepted strict extension | 6 | 118629 |
| Late-rejected strict extension | 6 | 186 |

Source admission (actual Node/Bun exact reference checks; no timing):

```sh
export PEGGY_MODULE=/absolute/path/to/node_modules/peggy
node tools/peg-wode-search-grammar/oracle.cjs --corpus > \
  tools/peg-wode-bench/search-grammar-corpus.json
python tools/peg-wode-bench/bench.py --suite wode-search-grammar \
  --verify-inputs --bun /absolute/path/to/bun
```

The existing timed harness is reused, with the whole canonical fixture
and benchmark-only extensions verified in the **same** Native and WASM
artifacts that would be timed. The Native benchmark adds
`--preflight-only` (checks exact capture/resource/trim tests and every
group checksum before exiting). The JS/WASM host has an equivalent
non-timing mode. Every requested host variant must pass before any
runtime measurements. `--pause-file PATH` pauses after builds and
preflights for controlled timing coordination.

```sh
python tools/peg-wode-bench/bench.py --suite wode-search-grammar \
  --blood /absolute/path/to/blood --bun /absolute/path/to/bun \
  --scratch /absolute/path/to/scratch --output tools/peg-wode-bench \
  --pause-file /absolute/path/to/start-timing-signal
```

The default `--suite all` remains the original three historical
families. Both Search suites are opt-in. Scope, grammar/source/golden
pins, exact corpus hash, actual integrated or dirty base revision,
complete PEG package digest, generated benchmark source digests and
preflight status are distinct from all historical benchmarks.
The original full-grammar native oracle and its trailing-space-only
normalized integration source are two specifically reviewed SHA256
variants. Normalization removes exactly 20 trailing ASCII spaces on
20 lines. Source admission verifies the actual hash and normalized
digest, records which variant was used, and refuses every other
variant. Strict receipt comparison does not treat these different
source identities as identical.

WASM timing is an internal guest kernel, not per-query host transfer,
JSON encoding, browser startup or UI latency. Rejected Peggy exceptions
and Blood None differ. Preserve accepted/rejected and real input
groups, individual runtime/host identities, multiple measurement
orders and raw samples; do not infer an overall speedup from one group.

### Measured exact-rule closure baseline

All 1,274 tagged captures (including benchmark-only extensions), resource
and trim checks and ten group checksums passed pre-timing in the actual
Native binary, Node/Bun Peggy, and Node/Bun freestanding guest kernels.
The Blood generator reproduced the reviewed parser byte-for-byte nine
times. The generated parser is 386,664 source bytes; the Native benchmark
artifact is 1,433,792 bytes and the freestanding guest is 1,601,040 bytes
(413,079 deterministic gzip bytes). These artifacts include the embedded
corpus/preflight code, not just parser implementation. Both WASM hosts
verified zero imports.

[Raw full-rule receipt](wode-search-grammar-linux-x86_64.json): 700 measured
samples, two reversed engine orders, all ten groups. Blood 0.0.30,
clang/LLD19.1.7, Peggy5.1.1, Node24.24.0, Bun1.4.5, Linux x86_64 AMD EPYC
9V74, 9 reported CPUs. Coordinated quiet window UTC21:38:59–21:42:57,
no concurrent team compiler jobs observed; shared host, not exclusive
physical hardware. Loadavg 1/5/15 min start2.26/3.88/4.87 →
end1.33/2.59/4.11. Build timings in the receipt predate the quiet window
and should not be read as controlled compilation performance.

p50 microseconds per input, forward → reverse pass (batch throughput,
not request-tail latency):

| Workload | Blood Native | Node Peggy | Node WASM kernel | Bun Peggy | Bun WASM kernel |
|---|---:|---:|---:|---:|---:|
| Accepted canonical1050 | 3.900→4.855 | 23.850→13.930 | 10.211→8.240 | 18.762→33.867 | 14.107→16.293 |
| Main506 | 5.847→4.762 | 13.407→10.897 | 16.676→17.402 | 23.639→44.007 | 32.287→23.493 |
| Upstream goldens75 | 5.044→5.150 | 27.091→11.487 | 13.662→17.099 | 31.432→41.061 | 26.437→26.051 |
| Realistic Main6 | 109.174→99.874 | 134.845→108.393 | 233.380→228.448 | 189.947→192.185 | 220.496→243.636 |
| Long accepted6 | 10.473→8.459 | 25.596→18.238 | 21.910→20.601 | 39.678→68.249 | 32.740→20.354 |
| Late rejected6 | 11.152→8.922 | 26.895→24.790 | 23.361→22.034 | 40.083→37.278 | 31.252→24.718 |

Native had the lowest observed p50 in both orders for these selected
groups, but the realistic Main advantage over Node Peggy narrowed almost
to parity, and Node WASM was slower than Node Peggy on Main/realistic
queries in both orders. Runtime rankings and speedup magnitude depend
on workload, not one universal ratio. Negative exceptions vs None
remain non-equivalent; see all mixed, rejected, short and long groups in
the raw receipt.

The measured source was the reviewed exact fixture and generator package
overlaid on dirty base `7bb683d`, before root whitespace-only normalization.
Actual native oracle SHA256 `5149ee9e…`; the separate normalized
integration source is `49553972…`. Both are reviewed pinned variants;
the actual measured receipt retains the original identity and exact
generator/package/kernel/host hashes. The final harness only adds
source admission/provenance support for the normalized equivalent.
Strict comparison refuses a different recorded source identity. No
claim is made about wrapper behavior, other MiniQuery dialects, or
end-to-end host/browser speed.

## MiniQuery Value closure benchmark (opt-in)

The independent `wode-miniquery-value` suite measures the exact 14-rule
closure of Wode MiniQuery at revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`.
It uses the existing source-pinned grammar, initializer, bindings, generated
Blood parser, and independently generated Peggy 5.1.1 expectation fixture.
It does not claim full MiniQuery parity or benchmark parser generation.

The exact corpus contains 481 cases (227 accepted, 254 rejected), with no
benchmark-only inputs. Its SHA256 is
`8d3fb32b0a426767cdd585e4cbb3d21f10482a40e9cdaa0402eeeb2fdbfc86b3`.
Numeric captures preserve IEEE binary64 words, including negative zero and
overflow; boolean values use explicit tags. Peggy exceptions and Blood
`None` are different rejection mechanisms. The following grouped counts
and structural checksums are fixed by the corpus:

| Group | Cases | Checksum per round |
|---|---:|---:|
| mixed | 481 | 10451982 |
| accepted_only | 227 | 10444108 |
| rejected_only | 254 | 7874 |
| short_base | 424 | 5603884 |
| long_base | 57 | 4848098 |
| value_start | 253 | 10411897 |
| ref_start | 114 | 26298 |
| name_start | 114 | 13787 |

For the Value, ref and name start rules respectively, accept/reject counts
are 170/83, 31/83 and 26/88. Set `PEGGY_MODULE` to the installed Peggy 5.1.1
module directory and provide a Wode checkout containing the pinned commit.
Run input oracle and JS preflight, or generate the isolated benchmark source
without invoking the Blood compiler:

```sh
python tools/peg-wode-bench/bench.py --suite wode-miniquery-value \
  --wode "$WODE" --verify-inputs --bun bun
python tools/peg-wode-bench/bench.py --suite wode-miniquery-value \
  --wode "$WODE" --prepare-sources-only --scratch /tmp/value-sources
```

For a coordinated timing run, use a fresh scratch and receipt directory, and
an initially absent pause-file marker; release it only after the compiled
Native and zero-import freestanding WASM artifact preflights pass, and other
compiler jobs stop. The harness does exact capture and checksum verification
before timing. For example:

```sh
python tools/peg-wode-bench/bench.py --suite wode-miniquery-value \
  --wode "$WODE" --scratch /tmp/value-bench --output /tmp/value-receipts \
  --pause-file /tmp/value-release --blood blood --bun bun
```

A prior controlled preflight verified all 481 cases across actual Native,
Node/Bun Peggy and WASM kernels; its timing window was interrupted before a
complete receipt could be persisted. No performance result is claimed for
this suite until a new complete receipt is validated. The default historical
`--suite all` remains unchanged.

### Measured MiniQuery Value closure baseline

[Raw MiniQuery Value receipt](wode-miniquery-value-linux-x86_64.json): 560
measured samples (eight groups, five engines, seven samples per group,
two reversed engine orders). The strict receipt comparator passed.
Every one of the 481 exact captures and all eight checksums passed
pre-timing in the actual Native executable, Node/Bun Peggy and Node/Bun
freestanding WASM kernels; both WASM hosts verified zero imports.
Native and WASM artifacts reproduced the prior preflight artifact
hashes byte-for-byte. Generated parser source: 79,953 bytes; Native
benchmark executable: 392,064 bytes; freestanding WASM: 309,130 bytes
(102,122 deterministic gzip bytes). The artifacts contain benchmark
corpus/preflight code, not just the parser.

Blood 0.0.30, clang/LLD 19.1.7, Peggy 5.1.1, Node 24.24.0 and Bun 1.4.5;
Linux x86_64 AMD EPYC 9V74 (nine reported CPUs). The coordinated timing
window was UTC 2027-01-02 04:19:26–04:22:27, with load averages
1.08/0.66/0.34 → 1.37/1.01/0.54 and no competing team compiler jobs.
This was shared hardware, not an exclusive physical host. The Native
and WASM release builds took 5.145s and 32.226s before this window;
generator timing is explicitly excluded.

p50 microseconds per input, forward → reverse order (batch throughput,
not request-tail latency):

| Workload | Blood Native | Node Peggy | Node WASM kernel | Bun Peggy | Bun WASM kernel |
|---|---:|---:|---:|---:|---:|
| All 481 | 0.550→0.695 | 13.428→10.616 | 1.670→1.762 | 12.591→10.384 | 1.563→7.424 |
| Accepted 227 | 0.557→0.597 | 3.684→4.549 | 1.405→1.242 | 8.789→6.237 | 1.213→1.301 |
| Rejected 254 | 0.589→0.593 | 18.306→19.681 | 2.762→2.167 | 13.520→15.336 | 2.984→1.474 |
| Short 424 | 0.555→0.663 | 11.312→12.537 | 1.964→1.626 | 12.302→10.565 | 1.971→1.807 |
| Long 57 | 0.558→0.484 | 6.578→7.413 | 1.248→1.413 | 11.138→10.393 | 1.103→1.114 |
| Value 253 | 0.503→0.524 | 9.975→10.167 | 1.247→1.547 | 14.487→10.962 | 1.574→1.560 |
| ref 114 | 0.692→0.533 | 13.825→9.814 | 2.290→2.396 | 12.832→12.274 | 2.555→2.252 |
| name 114 | 0.498→0.571 | 12.872→15.631 | 1.902→1.710 | 12.593→12.875 | 1.624→1.397 |

Native had the lowest measured p50 in every group in both orders. Its
accepted-only advantage over Node Peggy was 6.6x–7.6x; the mixed advantage
was 15.3x–24.4x but is influenced by the different rejection mechanisms.
Bun WASM's mixed group varied substantially by pass (1.563–7.424 µs).
These are not interchangeable workloads, and the measurements exclude
host transfer, startup and end-to-end UI operations. No full MiniQuery
or universal PEG speedup is asserted. The actual measured source was
base `f6bd165` with the exact reviewed benchmark harness overlay;
receipt provenance records the dirty base and individual source hashes.

## MiniQuery default Main closure benchmark (opt-in)

The `wode-miniquery-main` suite measures the exact 45-rule default Main
closure of the pinned Wode MiniQuery grammar. The base is all 283 Main
rows from the independently verified Main/QueryExpr fixture: 242 accepted
and 41 rejected, including 48 original Wode test inputs. QueryExpr is not
separately timed because both wrappers have identical expected captures;
the actual Blood preflight continues to verify both. The benchmark
adds 18 independent original-vs-exact-closure extension inputs only:
six realistic composite expressions, six long accepted expressions,
and six corresponding late-rejected expressions. These extensions are
not included in the base/mixed group or the 48 upstream goldens.

For each base and extension input, the original upstream Peggy parser
and extracted closure produce exactly equal raw ASTs (or both reject),
then the normalized representation is compared against the independent
previously admitted fixture for every base input. Every timed artifact
must pass exact capture/resource preflight and per-group checksums before
an external quiet timing window opens. Source admission pins all inputs,
including the original/reference provenance, expected Blood fixture,
trusted hooks, generated parser, benchmark oracle and normalizer.

The exact benchmark corpus SHA256 is
`6fa80e4a863950882d18c3ec2b8d2ff0d34cdef559a5e71e54d2d4b103aaed36`.

| Group | Cases | Structural checksum per round |
|---|---:|---:|
| mixed | 283 | 5563966 |
| accepted_only | 242 | 5562695 |
| rejected_only | 41 | 1271 |
| short_base (≤8 UTF-16 units) | 94 | 1623249 |
| long_base (>8 UTF-16 units) | 189 | 3940717 |
| upstream_goldens | 48 | 1093082 |
| realistic_main | 6 | 318186 |
| long_accepted | 6 | 3690214 |
| late_rejected | 6 | 186 |

This measures parser execution and equivalent semantic captures plus
structural checksums. JS materializes the normalized tagged result before
checksum traversal; the Blood hooks directly return that representation.
It is not an isolated bare-recognition or unmodified JS AST latency test.
WASM measures internal guest-kernel throughput, not per-query host bridge
or JSON transfer, startup, browser end-to-end latency, or the future public
typed AST. Rejected JS exceptions and Blood None are different mechanisms;
report accepted-only separately. Do not extrapolate to all 53 rules,
evaluation or parsing other languages. The prior Value/Search receipts
and the default historical `--suite all` remain unchanged.

Using a checkout containing the pinned Wode revision and the optional
Peggy 5.1.1 reference dependency:

```sh
python tools/peg-wode-bench/bench.py --suite wode-miniquery-main \
  --wode "$WODE" --verify-inputs --bun bun
python tools/peg-wode-bench/bench.py --suite wode-miniquery-main \
  --wode "$WODE" --prepare-sources-only --scratch /tmp/main-sources
```

Provide `PEGGY_MODULE` as the absolute path to the pinned Peggy module.
These commands have been verified with Node 24.24.0 and Bun 1.4.5,
and produce no timed samples or Blood builds. To measure, prepare fresh
scratch/output directories and an initially absent pause marker:

```sh
python tools/peg-wode-bench/bench.py --suite wode-miniquery-main \
  --wode "$WODE" --scratch /tmp/main-bench --output /tmp/main-receipts \
  --pause-file /tmp/main-release --blood blood --bun bun
```

Release the marker only after exact preflights complete and competing
compiler jobs have stopped. Two counterbalanced passes retain seven
raw samples per engine/group; the strict comparator rejects missing
or incorrectly ordered passes. There is no Main performance claim until
both passes complete and the receipt has been independently checked.

### Measured exact default Main baseline

[Raw Main receipt](wode-miniquery-main-linux-x86_64.json): 630 measured
samples (nine groups, five engines, seven samples per group, two
reversed engine orders). The strict comparator passed. All 301 base
and extension inputs, all nine structural checksums, the prior two-wrapper
oracle, and resource checks passed the pre-timing gate in the actual
compiled Native and both host WASM artifacts; Node/Bun Peggy independently
passed exact capture verification. Both WASM hosts asserted zero imports.

Blood 0.0.30, clang/LLD 19.1.7, Peggy 5.1.1, Node 24.24.0 and Bun 1.4.5;
Linux x86_64 AMD EPYC 9V74 (nine reported CPUs). The quiet timing window
was UTC 2027-01-02 05:02:57–05:06:27, load averages
1.06/2.85/3.63 → 1.21/2.02/3.13, no concurrent team compiler jobs.
Shared hardware, not exclusive physical CPUs. Native and WASM release
builds took 125.27s and 211.78s before that window while other team
compiler jobs were active; these are not controlled compilation timings.
Generated parser source is 315,406 bytes. Benchmark Native executable:
859,712 bytes (SHA256
`00a9c27f77bbc2d0f1f6450ed893eb1002f59374be78fe38c063597dd613434e`);
WASM: 884,023 bytes (245,073 deterministic gzip bytes; SHA256
`840819098344e5143d00a925127a02a710ac6aaf02ddfe247435d6f5486871ba`).
These include the golden corpus, extensions and preflight code.
The actual measured revision was base `085e6a8` with the exact reviewed
benchmark harness overlay, as recorded in the receipt.

p50 microseconds per input, forward → reverse order (batch throughput,
not per-request tail latency):

| Workload | Blood Native | Node Peggy | Node WASM kernel | Bun Peggy | Bun WASM kernel |
|---|---:|---:|---:|---:|---:|
| Mixed 283 | 12.680→13.387 | 27.122→46.683 | 39.547→43.915 | 50.105→37.140 | 35.591→45.024 |
| Accepted 242 | 13.769→16.706 | 23.436→16.522 | 37.628→44.473 | 28.721→33.446 | 57.126→43.664 |
| Rejected 41 | 7.059→6.942 | 62.747→48.463 | 35.917→20.069 | 54.390→59.076 | 19.313→24.179 |
| Short 94 | 9.848→9.277 | 20.904→23.914 | 24.203→26.510 | 30.260→29.667 | 19.103→28.400 |
| Long base 189 | 17.197→14.813 | 26.533→29.077 | 46.492→42.864 | 24.283→40.320 | 39.582→36.724 |
| Real Wode goldens 48 | 12.861→17.657 | 15.263→17.631 | 40.772→37.497 | 26.677→37.314 | 39.479→32.042 |
| Realistic Main 6 | 59.157→49.555 | 48.387→50.928 | 153.094→110.149 | 73.090→84.661 | 133.413→127.360 |
| Long accepted 6 | 320.374→404.840 | 216.738→237.929 | 1133.625→842.949 | 247.162→391.985 | 724.129→640.669 |
| Late rejected 6 | 375.220→432.248 | 243.370→335.015 | 928.329→879.793 | 451.638→370.774 | 630.388→784.215 |

The mixed group Native p50 is 2.1–3.5x faster than Node Peggy, but its
41 rejected cases disproportionately affect JS timing through exception
construction; result representation also matters. On accepted-only, the
same-order Node/Blood ratio is 1.70x forward and 0.99x reverse (a near tie,
with Native slightly slower in reverse). The 48 actual Wode test inputs likewise
reach parity with Node in reverse; realistic composites change winner
between the two orders. **Node Peggy is 1.5–1.7x faster than Native on the
long accepted expressions**, and also wins both late-rejection passes.
Bun Peggy also beats Native on long accepted workloads. WASM is generally
slower than Native and JS for accepted expressions; this is guest kernel
throughput, not host ABI latency. The results are workload- and
order-dependent, not evidence for one universal speedup.

The next optimization target is the long-expression construction path:
inspect capture cloning/allocation and repeated logical-chain rebuilding
before attempting changes, and rerun exact capture parity plus both
measurement orders after each optimization. This is a hypothesis for
profiling, not a measured root-cause attribution. No production typed AST,
all-53-rule runtime, evaluation or end-to-end browser speed is claimed.
