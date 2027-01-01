# ADR 0012: Canonical public DTO codecs and direct operation binding

Status: Accepted. Refines ADR 0011; does not replace Schema First.

Use `new`, `from_value`, `decode`, `to_value`, and `encode` for public
object DTOs. Nested objects need only the value conversion pair unless used
independently. Omitted optional fields are native defaults. Preserve null when
part of the wire contract. Keep Extension data only for unknown fields.
Typed operations bind a DOM from the DTO and decode a typed result directly,
retaining original HTTP bytes. Legacy raw views remain separate compatibility
APIs. The Responses compatibility conversion uses direct DOM admission instead
of serialization followed by parse.

The pinned compiler supports field defaults, standard JSON and JsonSchema
derives, but not a working formatter; current JSON derive drops unknown fields.
Do not switch to a lossy derived representation. Evaluate focused development-time
generation or native derivation with exact fidelity tests and measured impact.
Prefer a single authoritative field contract. Do not create a general IDL runtime.

Prioritize complete offline tool-call/result workflows, realistic examples,
streaming event completeness, and direct typed operations over isolated field
counts. SDK AST counts remain evidence, not canonical wire coverage denominators.

See [authoring conventions](../../docs/dto-conventions.md).

## Narrow production adoption

Responses CreateRequest alone uses the tracked tools/codec-gen/create_request.blood.in
source template. The generated provider file retains the exact preceding code
(with a provenance checksum comment); no extra generated fixture is maintained.
CI checks drift. Historical experiment remains reproducible from its pinned
commits. Do not generalize to required member aliases, discriminated unions or
other providers without concrete compiler-verified tests.
