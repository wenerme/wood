# Open-object codec generation

This is a deliberately small development-time generator, not an IDL,
runtime serializer, or automated provider schema translator. It generates
the production Responses CreateRequest and both token-detail DTOs directly. The original hand codec
at Wood b98f1d419f0478c2fc0215cd8135eb11f4ea958c
(source blob 1d26647bb5fe14cc083db5f6768694620238912a, reviewed OpenAI SDK
revision 3b72e6a13e23e746405fd3fe0b30746cda2c5532) contains 35 known fields
and 167 lines of manually repeated declarations, defaults, reserved keys,
readers and writers.

The only authoritative input to the generated DTO is
[create_request.blood.in](create_request.blood.in): reviewed Blood field
declarations, explicit shape rules for declared opaque JSON, and explicit
calls to existing handwritten nested codecs. Use custom for fallible read/write
helpers, and custom_infallible when only the reader may fail; generated
writers then omit the unnecessary failure propagation operator. Primitive FieldPatch codecs
use the same Wood helpers as the original. No new runtime dependency is introduced. The canonical production API at
a518d6998e3174254cb53d953262b026d9631f94 is preserved exactly: the
generator adds only its checksum header to that source. The endpoint
bridge remains hand-authored in the template and calls
`ResponsesRequest.from_value(move value)` directly, with no encode/reparse
cycle and no new failure type. The resulting provider file is checked in
for Blood compilation; the former duplicate generated fixture is removed.

The generator emits:

- Field defaults and an independently initialized extension bag, so
  CreateRequest{model:.Set("m")} works.
- One ordered reserved key set derived from the field declarations.
- Canonical new, from_value, decode, to_value and encode methods.
- Preserved decode_create_request[_value] and wire compatibility APIs.
- Explicit fallible codecs with existing unknown-member extension merge,
  exact integer/number readers, and provider-specific nested validation.

The initial historical experiment template's 45 maintained lines replaced 167 hand-maintained lines
(73% fewer for this DTO; 3,163 vs 8,650 bytes, 63% fewer).
The initial generated artifact was 133 lines / 8,931 bytes (3% more bytes than the
hand codec due to annotations and compatible aliases).
The initial 142-line / 6,409-byte Python emitter was shared tooling overhead, not
a runtime reduction. This one experiment does not establish an overall repository
line-count or build-size reduction.

## Scope and decisions

The pinned Blood 0.0.30 compiler accepts function calls in default
expressions (actual native tests confirm independent extension bags).
Existing native std.Json probes in
pkg/api/wire/schema_first_probe_tests.blood establish why derive alone
does not fit this DTO: unknown fields are skipped, distinct presence needs
omit_empty, open enums/nested unions require custom codecs, and native unsigned
decode rejects integral decimal/exponent spellings accepted by Wood.
blood show std.Json confirms to_json has no failure row; extension collision
and structural encoding failures must not be silently coerced. Native
Writer.field_patch already implements missing/null/value for faithful
closed std.Json fields; no need to replace it.

Only all-optional FieldPatch<T> objects with a final Extensions bag, same
wire/member names, and this namespace's existing helper conventions
are supported. Unsupported declarations/codecs and duplicate fields fail
generation rather than approximating provider semantics. Custom callbacks
remain independently reviewed Blood functions. Required members,
discriminated/untagged unions, alias names, shared nested objects,
cross-field validation, and provider strictness should be added only after
concrete reviewed cases justify them; this prototype does not infer those
semantics from SDK AST counts. A named opaque field remains partial schema
coverage, not a typed DTO.

## Reproducible checks

```sh
python3 tools/codec-gen/generate.py --check
python3 tools/codec-gen/test_codec_gen.py
# In an external scratch directory, using pinned installed Blood/Clang/
# Wasmtime and the already verified package cache (e.g. just fetch first):
tools/codec-gen/verify.sh /path/to/scratch
```

Without --check, the default invocation regenerates
`pkg/api/openai/responses/create_request.blood` from the authoritative
template. Both paths may be supplied explicitly for isolated experiments.
Never edit the generated provider file directly; amend the template and
run the generator. Python is only needed for code generation/drift checks,
not for Blood compilation or execution.

The historical verification script requires both exact Git commits
(b98f1d4 for the baseline and a518d69 for the original prototype) locally,
including full history if using a shallow checkout. It extracts the
original artifact and probe from the pinned prototype commit, not the
current template, copies the same baseline into isolated directories,
installs the same public probe into both, replaces only the generated
checkout's CreateRequest source, and never mutates the working checkout. It prints native/WASM release build
times and sizes and retains scratch directories. Measurements follow
native probe tests and use successive builds with the same verified cache;
they are not a portable cold-compiler or performance guarantee.

The shared importing-package fixture uses independent expected JSON,
all 35 explicit null fields, zero/false/empty values, exact integer
canonicalization and large numeric extensions, nested custom codecs,
unknown duplicate pairs, typed mutation, malformed values and extension
collisions. A generated-only test proves public defaults and canonical
methods in an importing package. No network, SDK execution, or credentials.

## Historical measured prototype (not the production adoption)

Actual pinned Blood 0.0.30 (#b47e811c), Debian Clang/LLD 19.1.7,
Linux x86_64, Node 24.24.0 and Wasmtime 52.0.1. Both isolated source
trees contain the same importing probe and the same repository dependency
lock. Only CreateRequest was replaced in the generated tree. Both ran the
native executable successfully and produced freestanding WASM with zero
imports, executing the same independent fixture (return 1).

| Probe release artifact | Hand codec | Generated codec | Delta |
|---|---:|---:|---:|
| Native executable | 481,240 B | 482,328 B | +1,088 B |
| WASM raw | 382,023 B | 382,056 B | +33 B |
| WASM gzip -n | 119,868 B | 120,014 B | +146 B |
| Native build wall time | 36.45 s | 25.90 s | observed only |
| WASM build wall time | 130.99 s | 26.95 s | observed only |

Single sequential builds, native probe tests already warmed each source
tree, shared compiler/package cache, BLOOD_JOBS=2, busy shared host.
The large time difference is not a reliable architecture or compiler
speedup measurement. No runtime throughput, whole-provider size, or
universal derive/codegen speed claim follows. The small artifact
differences show that reducing maintained repetition need not inflate
this particular selected codec substantially.

Verification receipts: Python generator/drift tests 4/4; hand-codec
importing native tests 1/1, generated importing native tests 2/2;
existing Responses reaching native scope 24/24 hand vs 25/25 generated
(the generated-only ergonomics test adds one reachable test).

## Production adoption checks

The production generated source at adoption is byte-identical to the
reviewed canonical CreateRequest at a518d69 after its generated header is
removed; consequently the historical size deltas are not new measurements
of adoption. The Python tests require exact production drift parity,
independent key order, one-source field expansion, fail-closed invalid
templates, and the direct owning DOM bridge. Existing Responses and
typed external-operation tests remain the principal native and WASM
behavior gates. No additional DTO families have been migrated by this
change; required fields and polymorphic shapes still need reviewed
extension of the generator.


The same restricted template language now owns `InputTokensDetails` and
`OutputTokensDetails`, retaining their existing tolerant read semantics,
known-field order, opaque cache-write detail and compatibility aliases.
`python3 tools/codec-gen/generate.py --check` validates all three targets
before returning; explicit template/output mode is unchanged. Both usage
DTOs have canonical construction and value/string codecs with defaults.
The historical CreateRequest-only measurements are not updated by these
additional generated source files. No new runtime dependency or IDL is
introduced.

An explicit `// schema: open-object` template marker opts into a narrow
standard `std.JsonSchema` trait emitter for nullable unsigned count fields and explicitly reviewed nullable object shapes.
The same declarations generate wire keys, codecs and schema properties;
unknown outer members remain open and the internal extension bag is never
a property. The exact u64 maximum supplements the standard nullable
integer schema. Unsupported field types or custom codecs fail generation
rather than approximating a schema. This describes the actual tolerant DTO,
not a claim of strict provider-requiredness or duplicate-key/lexeme validation.


`InputTokensDetails` also uses the opt-in schema emitter. Its declared
`cache_write_tokens_details` DOM field has an object-or-null schema rather
than the unconstrained schema of std.json.Value. The nested object
remains open; this does not claim typed nested cache TTL fields.
