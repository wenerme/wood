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
