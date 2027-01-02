# Public MiniQuery phase profile (native baseline measured)

This is a scratch-only, compiler-verified engineering benchmark harness.
The native phase benchmark has been measured in two reversed orders. It uses the native
formatter and ownership-first parser at exact Wood baseline `cd78a4d` and independently pinned Wode fixtures. No normal
library API, generated parser, resource limits, fixture or runtime
capabilities are changed. The source renderer creates a fresh isolated
workspace, appends a scratch diagnostic module in the copied
`wood.lang.miniquery` package (so private Capture remains private), and
uses a separately importing native consumer. Compiler checking, lint, native release compilation and exact preflight
have succeeded. This baseline predates subsequent shared scalar/value
extensions; the predicate cohort describes only the 89 legacy supported
reference cases, not every expression that a newer implementation might
lower.

## Distinct independent cohorts

`corpus.py` extracts all rows from three exact pinned reference sources and
checks their SHA256 digests. It does not run a parser, infer support from
JSON passthrough, or execute Wode code. Its deterministic projected matrix
SHA256 is `0562423766b9c45603253ed61f129aaa63861eb1ee44423a412480572c2088f5`.
Generate on demand instead of tracking a duplicate 349 KiB corpus.

- **Syntax / capture / public typed projection:** existing Main 301 inputs,
  grouped as 242 base accepted, 41 base rejected, 48 original Wode goldens,
  six realistic, six long accepted and six late rejected. The groups
  overlap intentionally. Two of 242 accepted base sources contain an
  unpaired UTF-16 surrogate; only the remaining 240 are valid UTF-8.
  Public `parse_ast` (UTF-8 string convenience) vs `parse_ast_units` is
  compared on those same 240, never a coerced or substituted string.
- **Predicate lowering:** all 89 exact existing Wode reference predicates
  and their 3,382 independently verified outcomes over 38 record rows.
  Truth outcomes are 625 True, 1,191 False, 958 Unknown, 608 evaluation
  errors. The 608 are actual runtime evaluator outcomes, NOT failed
  lowering; two valid lowered predicates (`1`, `"text"`) produce only
  evaluator errors under this contract. Six valid native expressions
  are deliberate lowering refusals and have separate measurements; 13
  invalid grammar inputs are syntax preflight refusals, not lower inputs.
- **Typed native formatter:** 253 pinned Wode source rows, of which 252
  have exact canonical spellings and one nonfinite refusal. 251 input
  sources are UTF-8 representable. Wood's strict readback resource limits
  may refuse a Wode-correct output; actual preflight determines the count
  of formatter successes, nonfinite and verification-limit refusals,
  records each separately, and validates candidate spelling plus actual
  Step/Depth/InputLimit on the expected readback for that last category.
  Never silently exclude such rows or count them as successful formatting.
  The other manual formatter string/number fixtures remain correctness
  tests and can become a separate future microbenchmark, not a mixture.

Only eight of the 89 supported predicates overlap the Main input corpus
and the formatter corpus. Therefore do not divide parser throughput on
301 inputs by lowering throughput on 89 or formatting throughput on 253
as if they were equivalent workloads. Preserve denominators and group
membership (including overlap) in all reports.

## What the phases actually measure

Public syntax is generated parsing plus typed projection, not a different
parser. `parse_ast` additionally converts UTF-8 input to UTF-16; this
benchmark prepares the UTF-8 string outside the timer, then lets the real
public API perform its own conversion. Internal Capture access is only
enabled through a scratch helper; it is not exposed in the real library.

Same source input and same limits are used for all applicable parse phases:

| Mode | Contract | Observation |
|---|---|---|
| 0 | generated `recognize_with` | bool acceptance; scoped semantic actions still construct captures |
| 1 | internal capture | presence/drop |
| 2 | public `parse_ast_units` | typed presence/drop |
| 3 | internal capture | exact domain-tag structural checksum |
| 4 | public `parse_ast_units` | equivalent typed structural checksum, no reverse tree creation |
| 5 | public `parse_ast` | same typed checksum, on the 240-input UTF-8 cohort only |

Checksum traversals agree on the independently expected normalized
Capture structural arithmetic, including binary64 words, UTF-16 units,
CASE missing condition vs ELSE, operators and ordered nested fields.
The typed traversal uses real `Name.as_str` / `Text.utf16` accessors,
which may copy, rather than inventing a faster public ABI. This means
modes 3/4 include actual value observation and traversal, whereas
modes 1/2 may benefit from compiler presence-only optimization. A
subtraction between phases is not an isolated allocation cost because
recognition also runs semantic actions and capture/typed paths differ.

Preflight compares actual raw Capture recursively and exactly against
independent Peggy expected captures for every accepted case. Typed output
is checked through identical normalized structural checksums and exact
comparison to typed projection of the independently expected capture;
that projection shares Wood's implementation and is a consistency
check, not a second independent typed parser. Independent native
formatter and predicate semantic matrices provide distinct validation.
Any unexpected parser error, checksum or shape disagreement blocks timing.

Lowering on prepared typed ASTs observes the shared predicate IR via
its own checksum domain; before timing, every supported row must match
independent canonical predicate formatting and all 38 Wode outcomes.
The prepared lowered checksum is an anti-elimination consistency value,
not independent semantic evidence. Unsupported lowering is deliberately
separate. Parsing, evaluator compilation and row evaluation are not
part of the lower-only timed phase. The formatter phase starts from a
prepared native typed AST and calls the real strict `format_ast_units`:
rendering, mandatory generated-parser readback and exact native AST
equality are **all included**, followed by UTF-16 output observation.
No candidate-only serializer shortcut is timed in its place. Successful
format rows and error categories are distinct. An unchecked JS formatter
is not a comparable anchor; a future JS result must include equivalent
readback and exact semantic comparison, on the same admitted cases.

## Resource limits are contracts, not performance regressions

Pinned `AstLimits.defaults`: 1,000,000 recognition steps, 256 generated
frames, 1,048,576 UTF-16 input units. Projection depth is independently
bounded at 256. Lowering has 64 depth, 65,536 node work, path segment
limit 64, membership limit 4,096. Strict formatter readback uses the
same generated parser limits, not the legacy parser's nesting model.
Independent scoped resource-boundary work showed 256/257/258 flat
subtraction operands all pass raw capture and 256/257 public projection,
while 258 hits typed `DepthLimit`; the same flat OR trio succeeds through
both capture and lowering. Arithmetic lower refusal is an Unsupported
feature, not a resource failure. Keep these controls outside throughput
cohorts; do not relax limits for a better timing result.

## Reproduce source preparation and compilation

From the repository root (use exact pinned sources):

    python tools/miniquery-public-profile/corpus.py --repo . --out /tmp/miniquery-profile-matrix.json
    python tools/miniquery-public-profile/corpus.py --repo . --out /tmp/miniquery-profile-matrix.json --check
    python tools/miniquery-public-profile/prepare.py --repo . --out /tmp/miniquery-public-profile-work

The source renderer pins the generator/hook/projection/public API and
format/equality/number source hashes. `profile-manifest.json` records
all copied/generated Blood source hashes (46 files); it explicitly
records zero builds and samples. The three development templates/bridge
helpers are confined to that scratch workspace. No credential, network,
FFI or production app dependency is added.

After a compiler slot is granted, use the pinned Blood 0.0.30 and Clang19/
LLD19, isolated cache and TMPDIR. First compile check/lint and existing
correctness tests (including resource controls); compiler diagnostics
are authoritative. The actual compiler identified three ownership/name diagnostics in the
initial draft: call the generated private `peg_limits_defaults()` and
clone the borrowed canonical string for the optional comparison. Those
source-only fixes are incorporated; four match-parameter renames also
remove all lint advisories. No semantic expectations were changed.

    cd /tmp/miniquery-public-profile-work
    blood --frozen check --all-errors
    blood --frozen lint
    blood --frozen test wood.lang.miniquery --engine native
    blood --frozen build wood.examples.miniquery_public_profile.main --release -o /tmp/public-profile
    /tmp/public-profile

No args runs **only** exact preflight, and prints actual predicate and
formatter category counts. Require 89 successful lowerings, six explicit
lower refusals, all 13 NoMatch syntax checks, all 301 Main capture/typed
controls, and 253 formatter rows across reported statuses. Any actual
resource refusal outside known classifications requires a separate
review and explicit group updates, not silently dropping it.

### Verified native baseline

Pinned Blood 0.0.30, Linux x86_64 native release, 46 copied/generated
Blood sources. The actual isolated run passed `check --all-errors`,
`lint` (zero findings), release build and no-argument preflight, all exit
0. The exact 301 Main capture/typed controls, all 89 × 38 predicate
behavior checks, six explicit lower refusals, 13 syntax NoMatch checks,
and 253 formatter rows passed. Formatter outcome counts: 252 exact,
one expected nonfinite-number refusal, zero verification-limit refusals.
The final lint-only rename produced a byte-identical release executable:
1,071,976 bytes, SHA256
`39ca15c8108b2ecc2d03721fe3ea1abe8b59ea59491fd8c3af84e90e69395711`.
The full source/command/artifact receipt is
[`verified-profile-manifest.json`](verified-profile-manifest.json) and
raw executable output is [`native-preflight.json`](native-preflight.json).
This preflight receipt itself contains no timed samples. No additional
native unit-test run or guest WASM build is claimed by it. The existing correctness tests remain a
separate regression gate. Re-render this baseline from its exact commit
and compare full source hashes against the receipt before interpreting
repeated measurements; the source renderer's shorter file pins alone
do not establish identical transitive dependencies.

A future WASM kernel can expose the same cohorts/inputs with zero host imports;
this first benchmark driver uses native Clock/Stdio/Env and is not a
browser measurement.

Only after successful preflight and a coordinated quiet slot, run the
actual native binary with explicit `--time` and `--time-reverse` flags.
Each group/mode uses the same 100ms consecutive calibration rule, two
warmup batches and seven measured samples. The reverse flag reverses
parse group and mode order, lower group order and formatter outcome-group
order (phase families remain separate; no cross-family ratio). Save raw
JSONL, exact source/artifact/toolchain hashes, host load, start/end UTC,
and independently recompute each per-input p50 and order-aware ratio.
Retain volatile or reverse results. A zero-case refusal cohort is reported
as zero, not timed. The formatter is verified readback, not serialization
only. This native profile has no JS comparison claim unless separately
measured on equivalent semantics and inputs.

## Measured native public baseline (2027-01-02)

Both native timing passes exited 0. The first started 06:07:01 UTC,
the reverse-order pass started 06:08:28, and measurement ended 06:09:53.
The shared Linux x86_64 host exposed nine logical processors on AMD
EPYC 9V74. At the three boundaries, load averages were
1.69/3.44/4.17, 1.28/2.88/3.91, and 1.09/2.43/3.66; runnable counts
were 1, 1, and 2. No other team compiler ran during this measurement,
but shared-host contention is possible. Exact source and executable are
the baseline documented above, not subsequent scalar/value extensions.

The raw forward and reverse passes each contain 287 measured samples,
41 cells × seven samples. Each measurement retains actual batch elapsed
nanoseconds, case count and calibrated rounds. The checked-in summary
uses per-input median microseconds; it is recomputed from raw JSONL
with:

    python tools/miniquery-public-profile/check_timing.py \
        tools/miniquery-public-profile/receipts/native-forward.jsonl \
        tools/miniquery-public-profile/receipts/native-reverse.jsonl

[Host and raw file provenance](receipts/native-host.json);
[full recomputed medians and same-cohort ratios](receipts/native-summary.json).
The validator rejects incorrect preflight, sample order, missing samples,
changed denominators and invalid calibration rounds. All five mutations
were checked against the actual receipt.

### Same-cohort equivalent observed result

Capture and typed checksums observe the same normalized structural
information. The typed/capture column is the ratio of median cost
(less than one means lower observed cost), separately for each pass.

| Input cohort | Cases | Capture µs F/R | Typed µs F/R | Typed/capture F/R |
|---|---:|---:|---:|---:|
| Base accepted | 242 | 8.193 / 7.753 | 13.896 / 9.190 | 1.696 / 1.185 |
| Original Wode goldens | 48 | 8.034 / 8.813 | 14.832 / 10.884 | 1.846 / 1.235 |
| Realistic accepted | 6 | 35.096 / 28.388 | 35.105 / 29.125 | 1.000 / 1.026 |
| Long accepted | 6 | 184.934 / 153.093 | 196.635 / 157.796 | 1.063 / 1.031 |
| Base rejected | 41 | 9.073 / 5.083 | 5.915 / 4.971 | 0.652 / 0.978 |
| Late rejected | 6 | 178.266 / 161.317 | 149.462 / 136.098 | 0.838 / 0.844 |
| Unpaired-surrogate accepted | 2 | 5.540 / 6.496 | 6.486 / 9.022 | 1.171 / 1.389 |

Typed results impose modest observed overhead on realistic and long
accepted inputs, and larger but order-sensitive cost on short accepted
and golden inputs. This is a whole-path comparison, not a direct
allocation or projection-only measure. Rejected cases do not construct
a final typed AST; their lower observed cost is not evidence that typed
projection speeds parsing. Presence-only and recognition measurements
are retained in raw data; recognition itself executes scoped actions.
Presence-only typed/capture cost ratios were 2.260/1.160 for base
accepted, 1.430/1.069 for long, 1.116/1.155 for realistic, and
1.107/0.874 for goldens. The changed ranking for goldens and the large
accepted-order difference prohibit a stable presence-only overhead
claim. No allocation-count conclusions follow from these times.

For the separate identical 240-source UTF-8 cohort, UTF-8 convenience
versus UTF-16-unit typed checksum medians were 10.693/8.830 µs forward
and 7.463/16.676 µs in reverse (cost ratio 1.211 and 0.447).
The reversal is strong evidence against treating the timing difference
as a stable isolated UTF-8 conversion cost. The forward base-recognize
sample range alone was 8.29–39.90 µs/input, demonstrating considerable
noise despite quiet boundary snapshots. Keep all samples and both
orders; do not cherry-pick a rate.

### Separate lowering and formatting workloads

| Workload | Cases | p50 µs/input F/R |
|---|---:|---:|
| Lower + IR checksum, supported | 89 | 0.158 / 0.168 |
| Lower Unsupported refusal | 6 | 0.069 / 0.057 |
| Strict native format + reparse + equality + output checksum, exact | 252 | 10.086 / 10.847 |
| Nonfinite format refusal | 1 | 0.075 / 0.043 |

AST preparation is outside these clocks. The 89 lowerings are the
legacy predicate cohort, not a parse-and-evaluate benchmark or the
latest scalar extension. The six lower refusals and one format refusal
hit the 65,536-round calibration cap before a 100ms batch; their
short-run noisy numbers must not be treated as stable throughput.
Zero verification-limit format cases occurred and no corresponding
cell was sampled. The formatter includes readback verification.
Different case sets and contracts prevent cross-family ratios.

No Peggy JavaScript or WASM anchor was timed here. The earlier Main45
ownership A/B receipt is the independent JS/native/WASM performance
comparison for the **capture** workflow; the current public phase
receipt cannot be compared to it as if its fixture/observation contract
were identical. This report is a native phase baseline for future
controlled optimizations, not a universal performance claim.

## First controlled bottleneck diagnostics remain separate

Before additional parser optimization, prioritize compiling the previous
`tools/peg-wode-bench/main-profile` exact ownership A/B diagnostic source
(workspaces `phase-baseline`, `phase-candidate`, `sites-baseline`,
`sites-candidate` generated from the same pinned 45-rule benchmark).
Its four phases compare scoped recognition-with-actions, capture
presence/drop, capture+checksum, prebuilt checksum. The scratch-only
site meter counts local budget steps, explicit capture/label Vec
construction/pushes, semantic hook calls and explicit chain label/head/
right/prior-child clone node work versus candidate moves. These are
semantic site counts, **not allocator calls or actual copied bytes**.

First verify both unmetered and metered builds against the exact same
301 capture cases, nine group checksums and resource controls before any
interpretation. Compile site tools separately, execute `wood.examples.peg_main_sites.main`
for baseline and candidate, retain JSONL raw counters, and never time
instrumented artifacts. Build/execute `wood.examples.peg_main_phase.main`
only in a later authorized quiet slot, paired baseline/candidate order.
If semantic work/step counts differ, inspect before attributing an
ownership change. If a scratch instrumentation compile fails, preserve
exact diagnostics and correct the instrumentation only, not production
parser semantics. No actual counter, allocation or timing results are
claimed here. The ownership A/B receipt already measured throughput gains;
instrumentation is intended to clarify which work changed.
