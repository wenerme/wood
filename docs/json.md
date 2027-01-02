# JSON foundation

Wood uses Blood std.json.Value, std.json.Doc, std.json.Writer and std.FieldPatch rather than introducing a second DOM or generic serializer. The portable wood.json package implements only needed policy: strict Unicode admission for text/bytes, ordered duplicate-aware field queries, immutable field edits, and exact nonnegative integer views with explicit RFC 8259 number lexeme checks. wood.api.wire reuses those primitives and translates field errors into protocol-specific typed errors; its shape helpers stay at the wire boundary. wood.jsonschema reuses strict parse and number lexeme validation; schema documents additionally refuse duplicate names throughout their object graphs.

- Parsed values retain original number lexemes and ordered object members including duplicates. Semantic JSON and number lexemes/order can round trip; original whitespace, escape spelling and raw transport bytes do not. For signatures or byte replay, keep original bytes separately.
- A queried/edited field must be unique. Unknown duplicate fields are retained unchanged; ambiguous selected keys fail. FieldPatch distinguishes absent, explicit null and value; explicit zero/false/empty preserved. Clear writes null; Edit.Remove removes the selected member; new members append. Known field replacement preserves position and does not append a collision.
- Invalid UTF-8 bytes and lone surrogate input are refused by strict standard parsing. Manually constructed malformed object key/value buffers are refused by field/edit, and invalid numeric lexemes by exact integer conversion. Generic edits do not recursively validate arbitrary user-constructed DOM; validate_dom provides explicit recursive numeric/shape/depth preflight (allowing unknown duplicate pairs). Req body encoding uses it; schema admission separately enforces duplicate checks with its own bounded evaluator. Do not encode manually malformed values as if validated.
- Parsing uses strict Doc validation and parses the original text/bytes to Value; Doc-to-Value in 0.0.30 can normalize numeric spelling. This is a deliberate double syntax pass, not a zero-copy promise. Editing borrowed DOM creates owned copies; schema's consuming builder can replace its own owned members. Caller controls document limits. No silent float conversion of numeric tokens, no generic JSON Schema validation claim.

Native sibling tests and the shared fixture corpus independently assert these semantics. See docs/jsonschema.md for schema construction and supported dialect/subset.


## Strict DOM admission at typed boundaries

For a typed service or other contract that requires unambiguous object
names, call `wood.json.validate_unique_dom(value)`. It uses the same
numeric-lexeme, key/value-buffer and standard depth rules as `validate_dom`
and rejects repeated object names recursively. Duplicate-tolerant
`parse`, `validate_dom`, field queries and editing retain their existing
wire semantics. No first/last duplicate selection, deduplication,
canonicalization or Unicode normalization is performed.

`UniqueDomError` distinguishes `Duplicate`, `MalformedObject`,
`InvalidNumber` and `TooDeep`; each carries the first offending
RFC 6901 JSON Pointer in depth-first member order. An empty path is the
document root. A duplicate path identifies the ambiguous decoded member
name, not a selected occurrence. Separate objects may reuse the same
name. Path components escape tilde and slash per
[RFC 6901 §3](https://www.rfc-editor.org/rfc/rfc6901#section-3).
`wood.json.pointer_member(path, member)` is the shared low-level
encoder; its prefix is already a pointer, not a URI fragment.
This strictness follows the interoperability rationale for unique object
names in [RFC 8259 §4](https://www.rfc-editor.org/rfc/rfc8259#section-4).
It is an explicit Wood policy, not a claim that duplicate JSON is
syntactically invalid under the RFC.

Service input/output admission previously walked the DOM for structural
encodability and then recursively checked unique names. It now uses the
single shared strict DOM walk while retaining its existing InvalidInput
and InvalidOutput error mapping. The strict helper assembles diagnostic
paths while propagating a failure rather than building them for every
successful node. No performance ratio is claimed.
JSON Schema shares only the pointer encoder; its work-limited admission
and stricter numeric rules remain unchanged. Generic DOM checking has the
standard depth cap but does not introduce a separate total-work budget;
untrusted input size and any stricter resource limits remain the caller's
responsibility. No service, request or provider authorization is inferred.

The independent duplicate-path fixture checker uses Python's
pair-preserving `json.loads(object_pairs_hook=...)`; it verifies the
18 literal controls without treating the default Python/JavaScript
last-wins object behavior as a reference. Native and freestanding WASM
tests cover strict rejection alongside preservation of the original wire
lexemes and duplicate pairs.


## Plain JSON Pointer inspection

Use the bounded `wood.json.Pointer.parse(path, work_limit)` and
`pointer.resolve(root, work_limit)` to inspect an actual JSON Pointer such
as a Service/JSON Schema `instance_path` or `schema_path`. This is plain
[RFC 6901 §3–4](https://www.rfc-editor.org/rfc/rfc6901#section-3) lookup,
not schema `$ref` resolution, URI fragment decoding, JSON Patch or a
general path language. For example:

```blood
let pointer = wood.json.Pointer.parse("/properties/value/type", 10000u64)?
let selected = pointer.resolve(schema.as_value(), 10000u64)?
```

The empty pointer selects the root; slash selects the empty object member.
Only `~0` and `~1` escapes are admitted and decoded once. Percent signs and
Unicode names retain their identity (no URI-percent decoding or Unicode
normalization). Object keys preserve decoded names, including numeric-looking
names. Array indices must be canonical nonnegative decimal tokens with no
leading zeros, sign or append marker. Canonical enormous indices are missing,
not overflowed; an actual null target remains a successful lookup.

The lookup returns a borrowed view of the existing document
target, without converting numbers, cloning an entire subtree or changing
the source. It checks each traversed object for skewed buffers and requires
the selected key to be unique. Unrelated duplicate wire pairs are retained.
It does not admit or validate the whole DOM. Failures distinguish invalid
pointer syntax (UTF-8 byte offset), missing target, duplicate selected key,
invalid array index, non-container, skewed object and exhausted work limit.
Lookup failures identify the encoded path prefix through the failed
member/index; non-container or skewed buffer failures identify that actual
container location.

Pointer parsing and lookup each accept their own work budget. Parsing
imposes a maximum of 4096 bytes and 64 tokens; lookup charges the path,
token traversal and full object-member scans, including keys examined to
prove uniqueness. Array index syntax and overflow checks are bounded by
token length. The token-bound recursive lookup never fetches external
resources. There is no whole-document work budget or mutation support.
JSON Schema's separately bounded schema-location reference resolver
remains stricter than this arbitrary DOM inspection API.

The Wode server package declares `jsonpointer` 5.0.1 at revision
[52f5cf4](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/server/package.json);
Wood's immediate use case is inspecting actual Service schema and instance
diagnostic paths, not reproducing a Wode runtime dependency or claiming
library parity. Native tests include RFC 6901's reference document, exact
number spelling, missing/null distinction, duplicate-ambiguity and budget
controls. The Python pair-preserving reference checks 20 successful
lookups and 8 failure paths without using a last-wins object parser.


## Exact decimal comparison

Typed provider DTOs already use the native `std.json.Number` for fields
such as OpenAI Chat `temperature` / `top_p` and Gemini generation
configuration, so their original number lexemes remain available. Use
`wood.json.compare_numbers(a,b)` when the intended comparison is of exact
mathematical JSON numbers rather than text spelling or binary floating-point
conversion. It returns -1, 0 or 1.

For repeated comparisons, `Decimal.parse(number.text)` normalizes once and
returns an immutable `wood.json.Decimal` whose `compare` method is exact.
For example, `0.1250` and `125e-3` compare equal but retain different wire
lexemes in their source DTOs. The normalized read-only ASCII coefficient
and power of ten describe the mathematical representation; zero has an
empty coefficient, nonnegative sign and power zero. `is_integer` reflects
exact mathematical integrality, not lexical integer-token syntax.
No implicit numeric conversion, rewriting, addition, multiplication or
general decimal arithmetic is introduced.

The public parser refuses malformed RFC 8259 number text
(`DecimalError.InvalidNumber`) and enforces the existing JSON Schema
decimal limits: at most 4096 bytes and textual exponent magnitude at
most 1,000,000 (`DecimalError.Limit`). Exponents are not expanded into
digits. The normalized exponent may shift by removing fractional or
trailing coefficient digits within the admitted lexeme. Schema validation
shares this primitive for exact comparison and coefficient-based
divisibility; its existing schema/instance syntax admission, logical work
charges and diagnostic errors remain authoritative. Public decimal
admission independently checks syntax even when the original caller has
already validated a DOM. No runtime performance improvement is claimed.

Native fixtures compare 24 exact decimal pairs plus malformed/limited
inputs; a separate Python `decimal.Decimal` oracle verifies their
mathematical order without floating-point rounding. A provider consumer
test compares the actual OpenAI Chat sampling DTOs and asserts unchanged
wire spelling. The portable example exercises exact values beyond u64
through schema bounds and direct comparison.


### Exact bounded divisibility

The normalized `Decimal.is_multiple_of(divisor, mut budget)` method tests
whether the exact quotient is an integer. A positive divisor is required;
zero (including signed zero) or negative divisors return
`DivisibilityError.InvalidDivisor`. Normal non-multiples return false,
whereas exhausting the coefficient-work budget returns `Limit`.
For example:

```blood
let amount = wood.json.Decimal.parse("1.05")?
let step = wood.json.Decimal.parse("0.05")?
let budget = 100000u64
assert amount.is_multiple_of(step, mut budget)?
```

This is the same bounded coefficient divisibility used by JSON Schema
`multipleOf`. It cancels powers of two and five from the divisor as
appropriate and performs long division of bounded ASCII coefficients
without expanding arbitrarily large decimal exponents or computing a
quotient. Negative numerators and mathematical zero follow exact
integer-quotient semantics. The mutable budget is shared across
successful calls and normal false results, and charges comparisons,
coefficient scans/cancellation and remainder work. A Limit must abort
the aggregate operation, not be handled as ordinary false; parsing
has the independent existing Decimal input limits.
JSON Schema delegates to this portable method with its existing
aggregate work charges and typed failure mapping intact. No general
arithmetic, arbitrary precision quotient or performance claim is made.

Wode's
[ListQuery integer-like contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/resource/ListQuery.ts)
and [OpenAI Files bounds](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/api/openai-files/schema/OpenAIFileSchema.ts)
use `multipleOf(1)`; `Decimal.is_integer()` is equivalent for that
specific positive divisor. Noninteger divisors are useful for explicit
config or application step constraints, not assumed provider restrictions.
This is exact mathematical semantics, not a reproduction of Wode's
binary-number coercion policy. Independent Python `Fraction(Decimal)`
fixtures cover 28 comparisons without a rounded quotient; separately
test huge admitted exponents and work exhaustion in Native/WASM.
