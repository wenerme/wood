# Measured native Main45 packed-keyword A/B

After the second transient environment reset, both exact unmetered
native release artifacts were rebuilt using Blood 0.0.30, Clang19,
Linux x86_64, BLOOD_JOBS=2. The baseline matches the archived ownership
candidate source tree byte-for-byte; only the one reserved predicate
block differs. Both binary SHA256 values also matched their previous
exact rebuild: baseline `4be00246…` (865,856 bytes), packed
`5ce692da…` (864,064 bytes). Independent exact native capture/resource
preflight and all nine checksum groups succeeded before timing. See
[`preflight.json`](receipts/native-ab-timing/preflight.json).

The exclusive quiet timing slot ran from 2027-01-02 06:59:32 UTC to
07:00:42 UTC, forward baseline→packed and reverse packed→baseline.
All four executions exited 0, seven measured samples for each of nine
groups, 252 total and 18 same-order median ratios. Load averages moved
from 0.82/0.28/0.10 to 0.94/0.43/0.17; one runnable at start/end,
two at the reverse-baseline boundary. Shared host contention remains
possible despite no competing local compile. Raw files and host
records are in receipts; `check_native_ab.py` reconstructs the checked
[summary](receipts/native-ab-timing/summary.json) from the exact sample files.
Re-run directly from the repository root:

    python tools/peg-wode-bench/keyword-profile/check_native_ab.py \
        tools/peg-wode-bench/keyword-profile/native-ab-manifest.json \
        tools/peg-wode-bench/keyword-profile/receipts/native-ab-timing/preflight.json \
        tools/peg-wode-bench/keyword-profile/receipts/native-ab-timing
Each cell's p50 is elapsed_ns/rounds/cases converted to µs.

| Group | Cases | Forward p50 µs base → packed | Reverse p50 µs base → packed | Speedup F/R |
|---|---:|---:|---:|---:|
| mixed | 283 | 8.004 → 6.734 | 6.957 → 6.231 | 1.189 / 1.116 |
| accepted_only | 242 | 8.123 → 7.096 | 8.204 → 7.436 | 1.145 / 1.103 |
| rejected_only | 41 | 4.338 → 4.031 | 4.907 → 4.349 | 1.076 / 1.128 |
| short_base | 94 | 5.015 → 4.614 | 5.003 → 4.897 | 1.087 / 1.022 |
| long_base | 189 | 8.231 → 7.181 | 8.974 → 7.582 | 1.146 / 1.184 |
| upstream_goldens | 48 | 7.467 → 6.852 | 7.704 → 7.676 | 1.090 / 1.004 |
| realistic_main | 6 | 24.621 → 22.352 | 27.344 → 23.391 | 1.101 / 1.169 |
| long_accepted | 6 | 147.247 → 117.339 | 133.264 → 131.022 | 1.255 / 1.017 |
| late_rejected | 6 | 134.096 → 117.294 | 147.138 → 120.638 | 1.143 / 1.220 |

All 18 medians favor the packed lookup, but a few are near parity,
particularly the reverse upstream goldens (1.004×), short base (1.022×)
and long accepted (1.017×), whose forward speedup was 1.255×. The
accepted-base group is 1.103–1.145× faster in both orders, realistic
1.101–1.169×, mixed 1.116–1.189× and late-rejected 1.143–1.220×.
This is modest measured improvement on the specific native capture
+ checksum workflow, not a universal speed claim or isolated allocation
measurement. The sample ranges overlap for several cohorts; no
statistical significance or fixed percentage is asserted. The
deterministic native binary is 1,792 bytes smaller.

There are no JavaScript or guest/browser WASM timings in this run. It
must not be substituted for the separate JS/native/WASM ownership
benchmark or public typed phase workload. Fresh site counter
receipts are separate from measured native execution; instrumented
artifacts were never timed. Both exact meter executions yielded
byte-identical 1,830-row outputs. For the default capture path, mixed
283 inputs made 714 reserved calls (142 length eligible); accepted
242 made 613 (106 eligible); the realistic six made 50 (38 eligible);
long and late-rejected six each made 270 (270 eligible). All sampled
labels were valid and ASCII. This confirms dynamic exposure to the
changed lookup, not an isolated allocation or causality estimate.
See [meter summary](receipts/native-meter/summary.json).
