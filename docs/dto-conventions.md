# Native DTO conventions

Schema First makes wire contracts useful independently of clients or transport.
Prefer `Type.new(required_fields…)` and public fields. Direct struct literals are
also valid; use native default field expressions for omitted values, including
independently initialized empty extension bags where supported. Constructors
should not repeat every optional initializer. Prefer native enum variants for unions.
Use these object entry points:

- `Type.from_value(value)` structurally decodes a JSON DOM.
- `Type.decode(text)` parses the wire document then delegates to `from_value`.
- `value.to_value()` builds a DOM from authoritative typed fields.
- `value.encode()` serializes the result of `to_value` once.

Nested DTOs may only need the two DOM conversion methods. Bytes are UTF-8 host
boundary data, not a distinct codec. Legacy `wire()` methods and free functions
delegate to canonical methods during migration; do not add them to new types.

## Presence, validation and ownership

Required fields belong in the constructor; optional fields default to omission,
not a guessed server default. Use native Option where absence is the only
meaningful optional state, and FieldPatch where explicit null must round-trip.
Existing tolerant readers may preserve null outside strict request contracts.
Use integers for exact counts, open enums for future values, and std.json.Number
for preserved numeric lexemes. `wood.json.number_from_f64(0.25)` constructs a
finite number with the standard JSON encoder; it cannot recover an original
decimal spelling and returns None for non-finite values.

Typed fields own modeled values; extensions contain exclusively unknown fields,
not an extra copy of the known document. Named but raw nested shapes are partial
coverage. Reject ambiguous duplicate known names, malformed known fields and
extension collisions. Unknown duplicate pairs remain ordered. Semantic fidelity
is not byte-for-byte replay of known field order. Preserve unknown enum variants
and distinguish request, final output and partial streaming shapes.

Keep strict request/business admission separate from structural wire decoding.
For example Chat `Request.validate_roles()` checks required role fields and
known content options; it does not execute tools or enforce provider policy.
Use std.json.Bad for syntax and wood.api.wire.WireError for wire structure.

## Operations and migration

Native DTOs never depend on operations. Bind their DOM directly in wood.req, then
decode the typed response once. Never serialize and reparse into a raw wrapper
merely to execute an operation. Existing raw wrappers remain separate forwarding
and inspection APIs, with their existing validation behavior. A typed operation
uses its typed contract instead of applying every legacy rule. Keep original
response bytes, status and metadata in the outcome.

Primary Chat, Responses and Anthropic Request/Response now use the canonical
methods. Migrate other DTOs as their contract changes; preserve legacy operations.
Avoid parallel authoritative implementations.

## Blood tooling

Pinned 0.0.30 std.Json and std.JsonSchema derivations are useful for closed
contracts. Current std.Json derives skip unknown fields and FieldPatch derivation
does not omit Unchanged. Explicit codecs remain necessary for open objects until
an actual generation/derivation prototype demonstrates fidelity. Evaluate
single-source field declarations, names, codecs and schema metadata on existing
DTOs, then measure compile time, runtime and Wasm size before expanding.

The pinned compiler reports `blood fmt` is not implemented yet. Use readable
multi-line code, meaningful field comments and `blood lint`. Prefer one major
DTO per source file. Test directly constructible workflows in importing packages
with offline golden fixtures, structural negatives, Native and freestanding WASM.
See [Schema First](schema-first.md).

The isolated [codec-generation experiment](../tools/codec-gen/README.md) is a
concrete single-source generator now used for Responses CreateRequest only.
The production generated output is identical to the preceding canonical source
except for its provenance comment. Other DTOs remain handwritten until relevant
contract shapes and measured validation justify generation. `just codec-gen-check` validates
determinism and unsupported-input refusal.
