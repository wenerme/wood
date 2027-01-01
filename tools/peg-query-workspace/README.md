# Optional PEG query workspace experiment

This is a host-owned, single-instance, synchronous fixed-capacity query workspace
for the existing freestanding Blood PEG query ABI v1. It does not change the
guest, parser, corpus, result representation, original fresh query API or its
baseline. No JavaScript grammar logic is introduced.

```js
const workspace = await loadPegQueryWorkspace(wasm, {
  inputUnits: 128, startUnits: 32, outputBytes: 4096
});
try {
  const result = workspace.query(new Uint16Array([120]), {start: "nested"});
  // Result is host-owned and remains valid across future queries / close.
} finally {
  workspace.close();
}
```

The three capacity values are explicit UTF-16 units / output bytes. The
defaults are 65536 input units, 4096 start units, 4096 output bytes. Each
instance retains four allocations (positive size even for zero-capacity slices:
input, start, output and 4-byte result length). Capacity is checked before
query execution: oversize input/start or requested output cap throws RangeError.
There is no automatic resizing or replay. Create a separate workspace with
larger capacities if needed. Guest output exhaustion is still the original
`{abiError:"output-limit"}` and consumes exactly one guest query. Query defaults
to the lesser of 4096 and workspace output capacity. Limits and typed parser
errors otherwise behave identically. It is suitable for explicitly bounded
interactive workloads, not arbitrary input without an admission decision.

Every memory access constructs a current view; no WASM memory view survives
a call. Results are copied and decoded before returning. A busy guard prevents
reentrant query or close during invocation, including option accessors. Normal
close frees all four allocations in reverse order; close is idempotent. On a
trap or malformed guest response, retire the entire instance and never call
the guest again (including free); drop the workspace object to let the JS
runtime reclaim it. WASM linear memory itself cannot shrink deterministically
on normal free, so close provides deterministic guest-buffer ownership, not an
OS resident-memory promise. Stats after a retired trap describe last known
allocations, rather than claiming an unverified successful free. There is no
global mutable workspace.

## Reproduce

Use the existing query guest release build and independent class corpus. See
`tools/peg-query-browser/verify.sh` in the parent snapshot. Exact checked
guest SHA256: `0821af790641015f0cf6af1df6a1df178ce87f7e6e0046a49acbfd8312d499f1`
(94,506 bytes), freestanding imports []. Corpus SHA256:
`a0f0c3f9ed169aee61cc196785ec9799131cc12376cf167f7143e4fa4fa1142d`
(676 independent Peggy 5.1.1 cases, 198 accepted / 478 rejected). Tests
compare both original and workspace to every exact tagged result and exercise
negative output, parser limits, reentrant lifecycle, bounds and normal close.

```sh
export PEG_QUERY_WASM=/absolute/path/to/peg-query.wasm
export PEG_QUERY_CORPUS=/absolute/path/to/class-corpus.json
node --test examples/peg-query-browser/workspace.test.mjs
bun test examples/peg-query-browser/workspace.test.mjs
node tools/peg-query-workspace/bench.mjs > node-forward.json
bun tools/peg-query-workspace/bench.mjs > bun-forward.json
bun tools/peg-query-workspace/bench.mjs --reverse > bun-reverse.json
node tools/peg-query-workspace/bench.mjs --reverse > node-reverse.json
```

Timing includes UTF-16 transfer, guest parsing and tagged JSON encoding,
copying and decoding the result, and identical result checksum. The original
fresh API allocates/frees four buffers for each query; workspace performs no
host-triggered guest allocations/frees during timed queries. It does not remove
the guest's own parse/capture allocations. Module compilation and instantiation,
workspace construction and close are outside timings. Benchmark uses same
128-input-unit/32-start-unit/4096-output-byte workspace for all cases; preflight
proves exact values for both APIs. Each corpus group uses identical rounds
within a pair, calibrated until both probes exceed 100ms, two warmups and seven
measured pairs, alternating order within each pass and reversing the corpus
and initial mode order between passes. Raw elapsed nanoseconds, query counts,
bytes transferred and allocation counters are retained. p95 nearest rank with
seven samples equals maximum; it is not a request tail-latency distribution.

Measured on Linux x86_64, AMD EPYC 9V74 shared cloud host, Node 24.24.0,
Bun 1.4.5, Blood 0.0.30 and clang/LLD 19.1.7 for the unchanged guest.
Other simultaneous compilation workloads were running on this host,
so timings are exploratory, not isolated CPU claims. The benchmark does
not compare guest-internal kernels or full Peggy against Blood. Browser
execution has not been locally attempted for this experimental lane.

## Measured outcome

All four 42-sample receipts have matching exact preflights and byte counts
within every fresh/workspace pair. Seven measured pairs per group and pass
(168 timed samples total). p50 microseconds/query (fresh → workspace):

| Runtime/order | Accepted | Rejected | Mixed |
|---|---:|---:|---:|
| Node forward | 11.07 → 10.21 | 53.33 → 34.53 | 38.13 → 23.74 |
| Node reverse | 74.97 → 26.44 | 17.38 → 25.83 | 28.99 → 19.76 |
| Bun forward | 55.73 → 31.50 | 29.70 → 37.84 | 22.21 → 29.08 |
| Bun reverse | 17.41 → 18.91 | 3.88 → 2.86 | 7.79 → 10.45 |

Node's mixed results favor workspace in both passes; Bun's mixed results
favor fresh in both passes. Accepted and rejected rankings also differ by
pass/runtime. No general end-to-end performance improvement is established.
Keep the default fresh API unchanged. This workspace remains an optional
experiment for callers who need specific explicit buffer ownership.

Across each run, 125,956–656,684 queries per API (including preflight,
calibration and warmup), the fresh API performed four allocations and frees
per query. Workspace performed exactly four allocations at open and four
frees at close; no buffer resizing occurred. Steady example reservation:
4,420 bytes and guest linear memory 1,114,112 bytes in both APIs. A distinct
max-input test reserved 2,109,444 host-buffer bytes, observed real guest
memory growth from 3,211,264 to 5,308,416 bytes, and subsequent small queries
remained valid with a stable plateau. On close, four frees and zero live
host-owned guest buffers were recorded; linear memory stayed at 5,308,416.
Actual Node/Bun tests both pass six of six including unchanged original
host tests (raw malformed ABI lengths/flags and original resource tests).
