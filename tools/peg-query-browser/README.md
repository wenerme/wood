# Freestanding PEG one-query bridge

A small vertical slice for a browser/Bun/Node workbench: one input, one
generated parser query, one deterministic native value returned through a
bounded ABI. The guest uses the existing generated class fixture's native
capture parser. The host has no PEG grammar, parser, fallback recognizer
or result reconstruction logic.

## ABI v1

The freestanding wasm32-unknown-unknown build exports memory,
blood_alloc(size, alignment), blood_free(pointer, original_size),
wood_peg_query_abi_version(), and:

    wood_peg_query_run(input_ptr, input_bytes,
                       start_ptr, start_bytes, has_start,
                       max_steps, max_depth, max_input_units,
                       output_ptr, output_capacity, out_length_ptr) -> i32

Lengths are byte counts except the scalar parser limit max_input_units.
Input and optional start name are **little-endian UTF-16 code units**
in raw bytes, not UTF-8. Odd byte lengths are invalid. The start flag
0 selects the default rule and requires zero start bytes; 1 selects an
explicitly named rule, including an empty name (a typed invalid-start
result). Guest input hard admission is at most 2,097,152 bytes
(1,048,576 UTF-16 units), start at most 8,192 bytes, output capacity
at most 1,048,576 bytes. Caller must supply valid, disjoint memory
regions and an initialized writable u32 output length. This is a
trusted in-process ABI, not protection against hostile hosts writing
arbitrary guest memory.

Status 0 returns a complete JSON envelope with exact ordered fields:

    {"kind":"accepted","value":{"kind":"text","units":[55357,56832]}}
    {"kind":"accepted","value":{"kind":"list","items":[{"kind":"null"},{"kind":"undefined"}]}}
    {"kind":"rejected"}
    {"kind":"error","error":"step-limit"}

Other typed parser errors include depth-limit, input-limit,
invalid-start-rule, invalid-limits and non-progress. A successful
Undefined or Null is not rejection; lone UTF-16 units are numeric and
not replaced by Unicode substitution. The guest writes deterministic
ASCII JSON tags and decimal code units directly into the bounded caller
buffer, without creating a second recursive JSON DOM or relying on
host serialization. The encoder checks every write. An invalid ABI
request is status -1, output-capacity overflow is -2; in either case
output length is zero, partial bytes are not a result and the host
does not retry implicitly. The parser's existing resource limits
remain enforced. The ABI's hard input bound also bounds conversion work
before parser admission.

## Host and browser fixture

The host accepts a JavaScript string or Uint16Array, an optional start
name (undefined for default), optional maxSteps/maxDepth/maxInputUnits
limits, and outputCapacity (4096 bytes default). It allocates four
caller buffers per query, uses fresh DataViews after allocation, writes
UTF-16 little-endian explicitly, initializes length, calls the guest,
refreshes views, copies and JSON-parses complete result before freeing.
Normal accepted/rejected/typed error and ABI overflow paths release
buffers in reverse allocation order. Stats record allocation/free
counts, normal live buffers, bytes and guest memory length. A trap or
invalid ABI envelope retires the entire instance instead of reentering
Blood's allocator; do not reuse a discarded instance. There is no
concurrent guest access or borrowed output handed to callers.

The small index.html is a local browser fixture with one input, start
selection, Run and actual guest result. browser.test.mjs drives it with
Playwright, and separately compares every official class reference
value including lone UTF-16 units with raw typed-array inputs in the
browser page. It is prepared for an authorized hosted Chromium gate;
local browser execution was deliberately not attempted after the prior
local Chromium restriction.

## Verify

From the repository root with pinned Blood 0.0.30 and Clang/LLD:

    tools/peg-query-browser/verify.sh /path/to/scratch

Set BUN_BIN to an official installed executable to run the same tests
in Bun. Set PEG_QUERY_HOSTED_BROWSER=1 only inside an authorized hosted
Playwright Chromium environment, not to bypass a restricted local
browser. The reference corpus is the independently verified class
benchmark JSON (676 cases, 198 accepted); PEG_QUERY_CORPUS optionally
overrides its path with that same corpus.

Actual Node 24.24.0 and Bun 1.4.5 tests verify all 676 exact result
envelopes, malformed raw byte lengths/start flags and genuinely allocated
oversized slices, typed resource/start errors, output overflow without
partial output or replay, balanced frees and stable memory after repeated
queries. A full 1,048,576 UTF-16-unit query forces actual guest memory
growth; a subsequent query succeeds with refreshed views and cleanup.
No claim is made about recovery from a deliberately trapped parser;
the host retires it fail-closed.

## Separate end-to-end measurement

Set PEG_QUERY_WASM to the actual compiled module and PEG_QUERY_CORPUS to
the same independent class reference, then:

    node tools/peg-query-browser/bench.mjs > /path/to/node-query.json
    /absolute/path/to/bun tools/peg-query-browser/bench.mjs > /path/to/bun-query.json

Before timing, every one of the 676 exact native result envelopes is
compared to independent Peggy-generated tagged values. Then execute
each query through the public host API, including allocation, UTF-16
write, guest capture and encoding, result copy/JSON.parse, normal
cleanup and structural result checksum. Each timed batch verifies
acceptance, checksum and exactly four allocations/frees per query.
Mixed/accepted-only/rejected-only are separate, calibrated to 150ms
with two qualifying probes, followed by two warmup batches and seven
measured batches per group. P50/p95 are batch-normalized ns/query,
not individual-query tail latency. The receipt records input/result
envelope byte counts, guest memory, module and source digests, runtime
version and every sample.

This is intentionally **not** the earlier guest-internal capture
kernel benchmark; it measures one genuine host-to-guest-to-host
round-trip including encoding and boundary costs, not a parser
throughput race. Shared-host variance and engine overhead are visible.
The fixture is the current action-free class capture subset, not all
Peggy, Wode or arbitrary user grammar.

## Measured initial one-query receipt

The guest was built with Blood 0.0.30 (#b47e811c), Clang/LLD 19.1.7,
release wasm32-unknown-unknown. Exact generated class source:
9641151c1a8e2ab3b0deefd18bf1bc10ab2b3917a4d43ed00ccbe0c05cff6561
from main 1a6e19ecfca34a60bc078dd603987e68307b1016. Compiling with the
entire corresponding class package (including its oracle and original
manifest) produced an identical guest binary to the minimal dependency
fixture. Module SHA-256:
0821af790641015f0cf6af1df6a1df178ce87f7e6e0046a49acbfd8312d499f1,
94,506 raw bytes, zero imports. The full-package guest passed the same
Node and Bun host tests, and the guest lint reported zero findings.

Separate measured receipts:
[Node 24.24.0](node-linux-x86_64.json) and
[Bun 1.4.5](bun-linux-x86_64.json). Linux x86_64 shared host,
AMD EPYC 9V74 (9 reported CPUs, unreserved).

| Workload | Node p50 µs/query | Node p95 µs/query | Bun p50 µs/query | Bun p95 µs/query |
|---|---:|---:|---:|---:|
| Accepted (198) | 30.41 | 56.34 | 30.54 | 70.18 |
| Rejected (478) | 16.82 | 24.77 | 12.80 | 32.75 |
| Mixed (676) | 17.52 | 26.67 | 41.31 | 105.62 |

Accepted p50 corresponds to approximately 32,881 queries/s on Node and
32,746 queries/s on Bun in this run. There is no stable engine ranking
from this single shared-host measurement. One-time module construction/
instantiation was 16.00ms on Node and 17.83ms on Bun, separate from
warm per-query batches.

Average input bytes (including start names) were approximately 23 per
query, returned tagged JSON bytes 153.8 for accepted, 19.0 for rejected
and 58.5 for mixed. Including exact preflight, calibration, warmup and
timed samples, Node executed 402,740 queries with 1,610,960 successful
allocations/frees; Bun executed 946,036 with 3,784,144 allocations/frees.
After timing, live caller allocations were zero, no guest was discarded,
and guest linear memory remained 1,114,112 bytes in both hosts.
Node/Bun process-wide max RSS observations were 59,504/76,396 KiB,
including the host runtime and corpus. These are not allocator profiles.

The local Chromium gate was not executed; the actual browser fixture
can be included in the authorized hosted gate. Full same-feature PEG
parser benchmarks remain a separate objective.
