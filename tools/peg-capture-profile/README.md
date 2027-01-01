# Action-free capture profiling receipt

This is an isolated analysis of the exact capture benchmark source
SHA-256 5ce2d07d524d040046d7cd8a0212a57014271598318594b71607774996ff8247.
No production parser changes were made in this measurement.

The same 132 cases and native capture values are preflight-verified.
Three modes run on the same generated parser/corpus: recognition only,
capture and check presence/drop (no recursive checksum), and capture
plus structural checksum. Seven uninstrumented 8,192-round samples per
mode/group follow two warmup passes; group/mode order alternates.
[Raw timings and allocator counters](measurements.json).

| Native mode | Accepted p50 ns/input (range) | Mixed p50 ns/input (range) |
|---|---:|---:|
| recognize | 209.2 (155.5–489.9) | 316.0 (107.5–771.4) |
| capture presence/drop | 759.0 (406.8–1,381.6) | 780.0 (287.2–1,979.9) |
| capture + checksum | 914.1 (363.2–2,520.2) | 977.4 (583.1–1,282.1) |

This is descriptive same-host evidence with substantial spread, not a
stable universal ratio. The capture cost includes its own bounded parser
path, value creation/destruction, and normal function/ownership costs;
presence-only optimization by the compiler is possible. The checksum
mode explicitly observes the whole tree.

## Allocation limitation and actual executed construction sites

The glibc-only interposition shim measures public malloc/calloc/realloc/free
calls and requested sizes in the native process. It never measured Blood's
internal arena/buffer operations or actual realloc-copy bytes. On all six
mode/group combinations, 0 rounds and 1,024 rounds had identical public
allocator counts and requested bytes (68 malloc, 4 realloc, 66 nonnull free,
35,001 malloc bytes and 3,872 realloc bytes in the accepted case).
No per-capture allocation count can be inferred from this probe.

A separate scratch-only instrumentation of generated source counted actual
execution of Vec construction/push and UTF-16 text-copy sites, plus
budget charges. It passed the same independent exact value preflight.
These counters are **semantic construction actions, not heap allocation
calls**, and no timing is taken from the instrumented executable.
[Raw construction-site rows](sites.jsonl).

| Corpus | recognize charge calls / steps | capture calls / steps | Text vectors / copied units | List vector constructions / pushes | Single-pick temp vectors |
|---|---:|---:|---:|---:|---:|
| Accepted (41) | 1417 / 3107 | 1909 / 3792 | 110 / 303 | 363 / 131 | 2 |
| Mixed (132) | 5105 / 11964 | 6721 / 14136 | 258 / 814 | 1379 / 306 | 5 |

The 41 accepted oracle value trees contain 109 Text nodes (301 returned
UTF-16 units), 55 List nodes (128 child slots), one Null and four Undefined.
Thus successful text copies are nearly all necessary under today's owning
Capture representation; text payloads are small. List constructor sites
far outnumber returned lists and pushes because alternative sequences
initialize a collector even when their first recognition fails. An empty
Vec may not allocate, so a skipped constructor is not a measured saved
allocation. This motivates testing a small sequence-collector deferral
first, with exact output/resource checks and a separate measurement.
Pinned Blood std.Vec.with_capacity is available but eagerly grows when
capacity is nonzero; pre-sizing before a prefix matches may be worse.
Single-pick temporary collector elimination is smaller (2/5 executions
in this corpus). Zero-copy Text changes public ownership/lifetime and is
not justified by this small-unit corpus alone. No parser changes are
recommended solely from allocator interposition.

No C or profiling dependency is added to Wood's normal development or
generated runtime.

## Optional reproduce (Linux/glibc development only)

Use the retained source from the capture benchmark and the pinned toolchain.
The generated source hash is checked before preparing isolated workspaces:

    python3 tools/peg-capture-profile/prepare.py --work /path/to/capture-bench-build --out /path/to/new-profile-work
    cd /path/to/new-profile-work/native
    blood --frozen build wood.examples.peg_capture_profile.main --release -o /path/to/profile-bin

Build the glibc-only shim separately with a development C compiler:

    cc -O2 -shared -fPIC tools/peg-capture-profile/alloc_probe.c -o /path/to/alloc_probe.so
    python3 tools/peg-capture-profile/measure.py --profile /path/to/profile-bin --shim /path/to/alloc_probe.so --output /path/to/receipt.json

The separate site workspace contains only scratch-instrumented generated
code. Do not publish that code as the parser or benchmark its timings:

    cd /path/to/new-profile-work/sites
    blood --frozen build wood.examples.peg_capture_sites.main --release -o /path/to/sites-bin
    /path/to/sites-bin
