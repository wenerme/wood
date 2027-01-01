# Experimental deferred sequence collector

The underlying profiling receipt showed many empty captured-sequence
collector constructions on alternatives that failed before the first
captured child. This experiment changes only code generation for sequence
captures: defer Vec.new<Capture>() until the first selected child succeeds.
Do not pre-size, remove single-pick vectors, change text ownership, add a
different result representation, or change step/depth accounting.

Historical resource-bounded capture source:
5ce2d07d524d040046d7cd8a0212a57014271598318594b71607774996ff8247.
Experimental regenerated source:
d11e0ce9883ae287625e067d80f5c6c808d5670ff5c79cc7637901a451f43dc6.
The historical capture benchmark receipt remains pinned to the former
source; this is a separate candidate and measurement, not a replacement
of previous results.

## Correctness

- Existing recognizer source/API unchanged.
- Capture output oracle: all 132 Peggy 5.1.1 input/start pairs produce
  the same exact nested native values or ordinary rejection.
- Three extra adversarial failure inputs (4096 unmatched units,
  star repetition followed by trailing failure, incomplete recursive
  nesting) were independently rejected by official Peggy on the tracked
  fixture. Native generated test also checks a bounded StepLimit instead
  of ordinary rejection.
- Both old/new native budget probes search every step budget from zero
  to the first non-StepLimit evaluation and compare the exact reference
  value/rejection at that threshold. All 132 minimum threshold entries
  are byte-identical; [shared vector](budget-thresholds.txt) SHA-256
  99eba2afb433c0ef3d483364dbd61afd76a8181c508029ad1aed4255c7bedb23.
- Actual native PEG tests 22/22, capture example 3/3; freestanding WASM
  build and execution success with Wasmtime 52.0.1 and Node 24.24.0,
  zero imports. Existing error/resource invariants still tested.

## Measured construction sites

Scratch-only generated-code instrumentation independently preflight-
checked complete values. [Original sites](sites-baseline.jsonl) and
[deferred sites](sites-opt.jsonl).

| Input workload / counter | Original | Deferred |
|---|---:|---:|
| Accepted: list Vec constructions | 363 | 58 |
| Mixed: list Vec constructions | 1,379 | 162 |
| Accepted: list pushes | 131 | 131 |
| Mixed: list pushes | 306 | 306 |
| Accepted: Text vectors / units copied | 110 / 303 | 110 / 303 |
| Mixed: Text vectors / units copied | 258 / 814 | 258 / 814 |
| Accepted: charge calls / budget steps | 1909 / 3792 | 1909 / 3792 |
| Mixed: charge calls / budget steps | 6721 / 14136 | 6721 / 14136 |

Construction site actions decrease 84% for accepted and 88% for mixed
inputs, while actual work-unit accounting and result writes/copies remain
the same. Empty Vec construction may not allocate and the compiler may
eliminate some unused work. Neither this instrumentation nor the previous
negative glibc allocator probe establishes a number of heap allocations or
bytes saved. No timing is taken with semantic counters enabled.

## Reproduce separated measurements

Use the capture profile scratch preparation and the exact historical
source. Build original and deferred generated modules in separate native
profile workspaces, replacing only the generated source in the deferred
workspace. The profile executable checks exact expected values first and
uses the same corpus, acceptance counts, checksums, compiler and Clock
timing as the original profiling receipt.

    python3 tools/peg-capture-opt/paired_timing.py --old /path/to/old-profile --new /path/to/deferred-profile --output /path/to/paired.json

The paired runner alternates old/new order, group and mode over 2 warmup
passes and 7 measured passes, 8192 corpus rounds each. Recognition is a
control (unchanged generator path); capture-presence/drop and capture+
checksum observe separate result costs. It checks both programs' sums
and records raw per-pair timings, not a single selectively chosen result.

For the resource-threshold vector, copy budget_vector.blood into each
isolated generated-parser package, and budget_main.blood into a separate
native example depending on it with caps [.Stdio]. Build both and compare
stdout. For site counts, use the capture-profile instrumenter on each
isolated generated file, checking the corresponding exact source hash.
Do not ship instrumented parser code or use instrumented times as
production throughput.

A follow-up can investigate direct single-pick storage or delayed
pre-sizing only if the measured improvement justifies the effort. The
full comparable Peggy/Wode performance benchmark remains pending.

## Paired native timing (no stable speed claim)

[Raw paired timings](paired-timing.json), seven paired 8192-round batches
after two warmup passes, with old/new and workload orders alternated:

| Workload | Old p50 ns/input | Deferred p50 ns/input | Median paired new/old ratio | Ratio range |
|---|---:|---:|---:|---:|
| Mixed recognition control | 379.8 | 306.3 | 1.031 | 0.291–2.824 |
| Mixed capture presence/drop | 1,053.6 | 955.3 | 0.975 | 0.676–1.523 |
| Mixed capture + checksum | 1,056.7 | 750.0 | 0.782 | 0.324–3.248 |
| Accepted recognition control | 163.8 | 373.4 | 1.573 | 0.312–10.696 |
| Accepted capture presence/drop | 791.5 | 1,070.2 | 1.339 | 0.240–5.534 |
| Accepted capture + checksum | 1,208.1 | 968.7 | 0.778 | 0.402–2.173 |

The unchanged recognition control itself varies greatly; the ratios are
not confidence intervals. Although checksum p50 paired ratios are below
1 on both groups, the large ranges, inconsistent presence-only results and
noisy control do not establish a stable throughput improvement. There is
strong source-level construction-site evidence and strong correctness
evidence, but no demonstrated saved heap allocations and no reliable
speedup claim. Review this as a low-risk reduction of unnecessary empty
collector construction, or keep the baseline if measured speed alone is
required. A quiet-host repetition with allocation/runtime profiling is
needed for a performance conclusion.


## Integration decision

This candidate is **not applied to the production generator**. The source
change is retained as defer-collector.patch for review and isolated
reproduction. Apply only in a separate checkout of the matching capture
generator baseline, regenerate, and verify both source hashes and reference
results before comparing. The measured reduction is in executed construction
sites, not a stable performance improvement. Keep the original capture
benchmark and CI snapshots unchanged until a repeatable speed benefit or
other material justification is established.
