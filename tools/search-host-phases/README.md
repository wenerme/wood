# Search host phase probes (development only)

The measured end-to-end typed Search benchmark includes typed parsing,
projection, tagged encoding, guest/host copies, JSON decode, allocations
and a structural checksum. A large output/input ratio by itself does not
identify the dominant time cost. These probes separate *workloads*, not
additive latency terms; do not subtract unrelated medians.

## Byte-count receipt

`lengths.json` deterministically records expected compact tagged JSON
output lengths and SHA256 for every one of the 512 immutable Main cases
from the pinned Search corpus. No parser executes when generating it:

```sh
node tools/search-host-phases/lengths.mjs > /tmp/search-lengths.json
cmp /tmp/search-lengths.json tools/search-host-phases/lengths.json
```

| Group | Count | Input UTF16 bytes | Tagged JSON bytes | Output/input ratio (totals) |
|---|---:|---:|---:|---:|
| All Main | 512 | 11760 | 272594 | 23.18 |
| Baseline Main | 506 | 9286 | 222294 | 23.94 |
| Independent upstream goldens | 75 | 1492 | 31952 | 21.42 |
| Realistic Main | 6 | 2474 | 50300 | 20.33 |

Groups overlap; one empty-input case has zero bytes, so per-case ratio
there is undefined. The previous independent actual no-clock host
preflight traversed all Main once and every group once, producing
1611 calls, 36772 input bytes and 849734 output bytes; these exact totals
are reproduced by the expected receipt. The prior timed process mixes
were not those uniform groups and must not be labeled per-group ratios.

`audit-receipt.py` and `transport-accounting.json` provide an independently
reconstructed transport accounting of the previous eight WASM timing
processes (no new parser execution or clock). The measured loop's fixed
control flow determines the count of calibration rounds from its recorded
final power-of-two round count: two traversals at each power of two
through the final count unless the final count is the cap, plus two
warmups, seven samples and one group-checksum traversal. Include the
separate initial 512 exact preflight queries. All eight reconstructed
query counts, input byte counts and output byte counts match the actual
archived counters exactly. Their process mix ratios range 21.675–22.505;
these are not per-group ratios, phase timings or byte throughput.

```sh
python3 tools/search-host-phases/audit-receipt.py > /tmp/search-transport-accounting.json
cmp /tmp/search-transport-accounting.json tools/search-host-phases/transport-accounting.json
```

Three strictly controlled cases are selected: index 3 (hello, 10 input
bytes, 206 output), index 1256 (status/owner/project, 94 → 1420 bytes),
index 1261 (24 logical range groups, 1652 → 36383 bytes). Exact lengths,
per-case hashes and selection come from the existing independent corpus,
not from a new schema or altered guest. Only ASCII wire values are used
because tagged text represents UTF16 units as numbers.

## Actual byte parity and fixed replay

Use the independently compiled, unmodified production typed Search
guest and its verified SHA256. This does not rebuild or time anything.

```sh
export SEARCH_QUERY_WASM="$PWD/target/search-query.wasm"
export SEARCH_QUERY_WASM_SHA256=<verified-sha256>
node tools/search-host-phases/replay.mjs
```

`replay.mjs` checks actual raw ABI output length and bytes against
independent expected tagged JSON for all 512 cases. A single allocated
64 KiB output buffer is reused; its fixed chosen result is resident
before a future measurement. The replay closure copies the guest output
(.slice), performs fatal UTF-8 decoding and JSON.parse, and returns the
same tagged object. It has no guest call, input copy, parser or encoder
and rejects stale closure use after a new result is prepared. No timing
or guest phase comparison is performed yet. A future timed loop must
consume each full tagged result with the same structural checksum used
by the end-to-end benchmark, separate fixed controls, warmups and orders,
and preserve raw receipts. This replay's fixed data intentionally avoids
the full varied corpus, so it is not a representative throughput ratio.
In particular, the output's bytes and address stay hot and the input
does not vary or cross the guest boundary. The original fresh host
allocates four buffers and recopies the UTF16 input on each query;
the original reusable host also recopies input and runs the parser and
encoder on each query. Neither original mode reuses a computed result.
Do not describe resident-output replay as reusable-query latency.
A future phase loop should keep the same output checksum consumer (or
report consumer-only separately), use identical fixture bytes and
bounds, and record clock/engine/order; no arithmetic subtraction of
unrelated p50s is justified.

Verified source-only byte receipt, and actual Node24.24 no-clock replay
preflight on original freestanding guest
`2a73d1e48ca09a889647a541b791dfe66bd48d027ec84fdb3ddfcbac229c4ce1`
confirmed 512 byte-exact results and all three fixed controls.
No browser or runtime measurement is claimed.

## Verified archive scope

This directory contains **only the verified byte-count receipts, source
audit and no-clock fixed replay**. The experimental prebuilt typed AST
encoder template, workspace preparation script and guest preflight
candidate are deliberately excluded: those require separate compilation
and exact byte proof before integration. No encoder isolation timings or
browser timing are claimed. The existing public Search API and shared
host/guest interface are unchanged.

The recorded `replay-preflight-node24.24.json` is the exact stdout of
the earlier actual Node24.24 no-clock replay on the independently
compiled original guest above. To verify a fresh compatible build,
retain its independently verified artifact hash in the environment and
run the same preflight. To reproduce the byte-for-byte historical
stdout, use the exact original guest hash (the artifact itself is not
archived here):

```sh
export SEARCH_QUERY_WASM=/path/to/independently-built/search-query.wasm
export SEARCH_QUERY_WASM_SHA256=2a73d1e48ca09a889647a541b791dfe66bd48d027ec84fdb3ddfcbac229c4ce1
node tools/search-host-phases/replay.mjs > /tmp/search-replay-preflight.json
cmp /tmp/search-replay-preflight.json tools/search-host-phases/replay-preflight-node24.24.json
```

A different compatible compiler build may have a different binary hash
but must pass the same exact corpus byte checks. Do not replace this
historical receipt with a new build's result.
