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
