# Public MiniQuery cross-host comparison

Prior Main45 capture/checksum A/B and public Native typed profile use
different revisions and cohorts; do not divide their timings to claim a
current typed AST speedup. This parser-only harness adds same-corpus,
equivalent-result observations across an immutable revision, Node/Bun
Peggy, and Native/Node/Bun WASM. No timing result until all ten receipts
pass validation. A previous complete preflight on ca9b4286 (old Node24
and Bun1.4.5) was lost with cloud reset during timing. Re-run with current
installed versions and fresh exact source; do not reuse stale numbers.

    python3 tools/miniquery-public-profile/prepare_compare.py --repo . --revision <40-hex-commit> --out /absolute/scratch

Renderer archives the exact revision and adds only isolated scratch
bridge/kernel. Records all Blood source digests and independent corpus
hash. In scratch use pinned Blood 0.0.30 and isolated cache/lock:

    blood pkg lock --offline
    blood --frozen check examples/miniquery-compare-kernel examples/miniquery-compare-native --offline
    blood --frozen lint wood.examples.miniquery_compare_kernel wood.examples.miniquery_compare_native --offline
    blood --frozen build wood.examples.miniquery_compare_native.main --release -o target/cross-native --offline
    blood --frozen build wood.examples.miniquery_compare_kernel.compare_run --release --emit cdylib --target wasm32-unknown-unknown -o target/cross.wasm --offline

Set PEGGY_MODULE to exact dev dependency Peggy5.1.1 path; preflight:

    node tools/miniquery-public-profile/compare_host.cjs js /absolute/scratch -
    bun tools/miniquery-public-profile/compare_host.cjs js /absolute/scratch -
    node tools/miniquery-public-profile/compare_host.cjs wasm /absolute/scratch /absolute/scratch/target/cross.wasm
    bun tools/miniquery-public-profile/compare_host.cjs wasm /absolute/scratch /absolute/scratch/target/cross.wasm
    /absolute/scratch/target/cross-native

Default preflight-only, no timing. Checked grammar, initializer and
normalizer hashes before Peggy generation; only exact reviewed fixtures
are executed. Native and WASM verify all301 exact captures and typed
projection, per-mode cohort checksums, WASM zero imports. JS verifies all
301 exact independent normalized results and equivalent checksums.

After coordinated quiet reservation, append --time or --time-reverse.
First order native, node-js, node-wasm, bun-js, bun-wasm; second reverse
entire order plus groups and phases. Retain ten JSONL receipts named
engine-forward/reverse.jsonl, source manifest, artifact SHA256, runtime/
compiler versions and host/load boundaries. Do not reuse older receipts.
Recompute with python3 tools/miniquery-public-profile/check_compare.py
--receipts /path/to/receipts. Seven samples after two warmups and two
consecutive >=100ms calibrations; max65536 rounds. Missing or partial
receipts not accepted.

Eight identical cohorts: base accept242, reject41, original Wode48,
realistic6, long accept6, late reject6, valid UTF8 accepted240, non-UTF8
accepted2. Blood modes 0 scoped recognition (actions still run), 1 capture
presence, 2 public AST presence, 3 capture checksum, 4 direct public AST
checksum; JS mode1 AST presence and mode3 equivalent normalized checksum.
No separate action-free JS recognizer. Presence vs checksum not the same
work; the normalized checksum includes JS normalization. Native/WASM use
same kernel, amortized cohort preparation inside each batch; JS prebuilds
strings outside batches. Guest timing excludes a per-query ABI/JSON bridge.
Rejected JS exceptions versus Blood typed failures differ in diagnostics.
Report both-order medians and volatility rather than one universal ratio.

## Measured baseline: b7335c5, 2027-01-02

[Raw counterbalanced receipts](receipts/cross-host-b7335c5/), [manifest](receipts/cross-host-b7335c5/receipt-manifest.json),
[recomputed medians and same-order ratios](receipts/cross-host-b7335c5/cross-host-summary.json),
[actual preflight](cross-host-preflight.json).

Actual pinned compiler check/lint (zero findings), Release Native and
freestanding WASM builds, all five engine exact301 preflights passed.
Native 830176 bytes, WASM873645 bytes, imports[]. Artifacts include corpus
and verification logic, not minimal parser sizes. Node26.15.1, Bun1.5.0,
Peggy5.1.1, Blood0.0.30 on shared Linux x86_64 AMD EPYC9V74, nine logical
processors. All other team compilers stopped. Quiet window
11:05:33–11:16:13 UTC; load averages 0.87/2.87/2.44 → 1.02/1.37/1.82,
one runnable at each outer boundary. Shared host external contention still
possible. All ten complete receipts (2128 timed samples, 1064/pass)
validated, with correct order, counts, rounds and matching checksums.

Equivalent typed AST/normalized structural checksum observation, p50
microseconds/input (forward / reverse):

| Cohort | Blood Native mode4 | Node Peggy mode3 | Bun Peggy mode3 | Node WASM mode4 | Bun WASM mode4 |
|---|---:|---:|---:|---:|---:|
| Accepted 242 | 8.368 / 7.102 | 20.356 / 19.263 | 27.436 / 21.638 | 23.398 / 21.299 | 29.488 / 29.367 |
| Wode goldens 48 | 8.495 / 8.866 | 21.435 / 15.261 | 32.949 / 30.443 | 30.486 / 24.115 | 23.684 / 27.342 |
| Realistic 6 | 27.598 / 25.734 | 45.481 / 42.257 | 68.230 / 59.645 | 82.173 / 68.425 | 84.698 / 103.222 |
| Long accepted 6 | 133.671 / 136.605 | 265.440 / 289.900 | 631.475 / 394.901 | 362.314 / 396.313 | 560.071 / 378.772 |

Blood Native is 2.43×/2.71× faster than Node Peggy on base accepted
checksum, and 1.99×/2.12× on long accepted. Presence-only observations
are less different: base accepted Native typed mode2 7.567/8.043 versus
Node Peggy mode1 12.852/13.203, long accepted 125.109/123.718 versus
141.175/138.292. Native capture checksum mode3 costs8.020/5.763
on base accepted and134.967/132.381 on long accepted; these are whole-path
measurements, not isolated projection cost. WASM remains generally slower
than Node Peggy on these accepted cohorts; Bun WASM vs Peggy ranking depends
on order and workload. All recognition, presence, capture/typed checksum
medians and raw samples remain in receipts. Rejected exceptions and typed
failure paths do not carry equivalent diagnostic workloads; no universal
engine or browser-latency claim. No per-query bridge included.
