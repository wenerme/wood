# MiniQuery packed-keyword experiment

This is a narrow, isolated experiment on the current ownership-first
Main45 parser. It does not change the grammar, lexical capture bindings,
resource limits, normalized AST, or provider compatibility. The existing
reserved predicate explicitly constructs an uppercase vector and a
nested 18-keyword table on every well-formed text-label invocation; this
source observation is not proof of allocator calls or dominant runtime cost.

The exact pinned Wode initializer has 19 entries, 18 distinct ASCII words
(LIKE is repeated), with length 2–7. The candidate folds ASCII into a
sentinel-prefixed u64 key and matches exactly the 18 encoded words.
All malformed label shape checks remain unchanged. The independent
Blood test expectation uses the original string set, not packed keys.
Test cases cover 376 mixed-case spellings, 8,576 ASCII substitutions, 67
surrogate replacements, 54 adjacent controls and four boundary inputs,
plus malformed internal capture checks.

## Reproducible isolated sources

From the current repository root, point the renderer at a separate
checkout of the exact pre-keyword baseline Wood `2b6a2aa` (the same
Main45 baseline files as the archived ownership candidate). Once the
keyword implementation is integrated, do not render from the new packed
source or silently update the historical pins:

    python tools/peg-wode-bench/keyword-profile/prepare.py --repo /path/to/wood-baseline --out /tmp/keyword-candidate
    python tools/peg-wode-bench/keyword-profile/prepare_native_ab.py --repo /path/to/wood-baseline \
        --candidate /tmp/keyword-candidate --out /tmp/keyword-native-ab

The first produces eight hook copies and one Blood test source. The exact
recovered candidate manifest matches the original source manifest byte
for byte. The second renders the checked-in original benchmark templates
against the pinned Main45 corpus and verifies the **entire** baseline
workspace tree against the durable ownership-first candidate manifest.
Only the reserved predicate/hook block differs in the packed workspace.
Both native timing executables must be newly built, and the baseline
historical executable hash is only a reproducibility comparison.

For the semantic site meter, copy the unmetered baseline into a temporary
root's `candidate` directory, then call the original archived
`main-profile/profile_sources.py` module's `sites(root,"candidate")`
renderer (not its timing commands). Pass the resulting
`sites-candidate` to:

    python tools/peg-wode-bench/keyword-profile/prepare_meter.py \
        --sites /tmp/keyword-meter-source/sites-candidate \
        --candidate /tmp/keyword-candidate --out /tmp/keyword-meter

The reconstructed meter includes the compiler-confirmed fix for four
missing semicolons preceding inline fail statements in the old scratch
instrumentation. The production code remains unchanged. Both metered
variants collect calls, valid labels, total UTF16 units, eligible lengths,
non-ASCII and predicate hits plus the original semantic site counters.
There are 1,830 ordered overlapping-group rows per variant, not 1,830
unique inputs. The meter checks charged steps against the original
budget subtraction. Never time an instrumented build.

## Validation and performance

Build/check/lint the isolated candidate workspace with pinned Blood
0.0.30; test the keyword controls, all seven original generated fixtures
and public MiniQuery typed/formatter/importer/resource controls. Re-run
pinned independent Peggy5.1.1 fixture checks and relevant zero-import
WASM targets. Preserve exact source and output artifacts.

Compile both metered native executables
(`wood.examples.peg_main_sites.main`), execute each with no timing,
and validate actual JSONL:

    python tools/peg-wode-bench/keyword-profile/check_meter.py \
        tools/peg-wode-bench/miniquery-main-corpus.json \
        /tmp/baseline-meter.jsonl /tmp/packed-meter.jsonl

The fresh native meter run rebuilt both exact executables and passed
check, lint, release build, execution and strict row validation. The
large Copy meter structs and one shadowed parameter produced three
scratch-only lint advisories per variant; production candidate lint
had zero findings. Both metered streams contain 1,830 rows and are
byte-identical, reproducing the historical raw and summary hashes.
[Manifest](receipts/native-meter/manifest.json),
[summary](receipts/native-meter/summary.json) and one deterministic
[gzip-compressed identical stream](receipts/native-meter/identical.jsonl.gz)
are retained. Decompress the raw stream, verify its SHA256 from the
manifest and reuse that exact data as both checker arguments:

    gzip -dc tools/peg-wode-bench/keyword-profile/receipts/native-meter/identical.jsonl.gz > /tmp/keyword-meter.jsonl
    python tools/peg-wode-bench/keyword-profile/check_meter.py \
        tools/peg-wode-bench/miniquery-main-corpus.json \
        /tmp/keyword-meter.jsonl /tmp/keyword-meter.jsonl

The independent checker previously compared the two separately executed
raw files before archiving a single identical stream. Site counts are
not actual allocation counts or copy bytes. No instrumented timing
was collected.

Separately build the unmetered native release benchmark entry point
`wood.examples.peg_broader_bench_native.main` in both exact A/B
workspaces, then run both with `--preflight-only` (all 301 capture and
resource controls plus nine group checksums). Timing is authorized only
after both preflight checks pass and an exclusive quiet slot is
available. Measure forward baseline→packed and reverse packed→baseline,
each with seven samples per group, preserve raw samples, host/load
snapshots and same-order ratios. No JS or browser measurement is implied
by this native-only experiment.

Actual native A/B results are documented in [native-ab-results.md](native-ab-results.md)
with raw samples and exact preflight. The independent current candidate
native and Peggy receipts are in `receipts/`. Historical execution before
scratch resets is separately recorded in
[historical-observation.md](historical-observation.md); those historical
artifacts were lost, and no historical keyword timing existed before the
new measured receipt.
