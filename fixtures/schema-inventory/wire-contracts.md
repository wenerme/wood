# Reviewed directional tool-workflow contracts

This complements the SDK declaration-site inventory. It is a narrow
reviewed **occurrence** slice, not a count of the entire API or a
denominator for completeness. It records 24 selected directional object
occurrences for stable-SDK P0 Chat, Responses and Anthropic Messages,
including the Responses input-items listing. "Stable SDK namespace"
describes the location of the upstream SDK API, not a guarantee that
every feature is GA. Beta/other protocols are outside this slice.

A contract ID includes protocol family, method/path, direction and
semantic occurrence. For each object the snapshot records observed
SDK field name and wire name, annotation stripped only of explicit
Required/NotRequired wrappers, syntactic requiredness, literal
alternatives, fixed discriminator and whether it is itself required.
Object member names are sorted independently of their source order.
Syntactic requiredness and SDK annotations are **not** guaranteed wire
validation or nullability. Nested type references remain references.
Do not sum these occurrence counts with the AST declaration-site counts.

The selected union membership and legacy alias checks establish the
actual referenced SDK object branches, not just their matching names.
Repeated declarations of the same input function-call output in
Responses input-item and input parameter modules are represented as one
reviewed occurrence with an equivalent SDK object site. Equality groups
span selected Chat request/final shapes (including the nested function
and custom payloads) and the Responses function-call-output item shared
by two endpoint contexts. Directional occurrences remain separate:
structural equality does not imply semantic substitutability.

## A concrete SDK extraction blind spot

The pinned Responses parameter source contains an omitted private
functional TypedDict base, not a public class declaration:

- request: wire `async`, optional bool, inherited from the reserved
  keyword base;
- response: Python member `async_`, wire alias `async`, Optional[bool].

Consequently `async` is **not output-only**. The snapshot includes
a reviewed supplemental field fact bound to the exact upstream module
SHA-256; optional source verification parses the actual functional
TypedDict from the immutable pinned Git object. A changed module hash
fails closed until re-reviewed, rather than silently propagating that
supplement. Ordinary checks use the integrity-checked SDK inventory;
upstream verification requires the pinned OpenAI source checkout.

## Directional differences to preserve

- Chat complete calls have required id,type,payload; partial streamed
  calls have required index but optional id,type,function, and partial
  name/arguments. Result messages have required role,tool_call_id and
  content. The old SDK alias ChatCompletionMessageToolCallParam is the
  function-only type, not the actual function/custom union.
- Responses function-call object parameter and final create output have
  optional id/status; input-items listing has the inherited function-call
  subtype with required id/status and optional created_by. The
  function-call-output request requires output/type and permits absent
  call_id/id/status. The output-item counterpart requires id/status.
  Delta and done argument events have separate event types and data
  fields; full output items must not stand in for stream fragments.
- Anthropic request tool_use has cache_control; output tool_use lacks
  it. Client tool_result is a distinct input object with required
  tool_use_id/type; content/is_error/status/toolset_name/cache_control
  are SDK-optional. The nested input_json_delta is enclosed by a
  content_block_delta event with its own index and discriminator.

## Wood evidence and limits

At audited Wood a518d6998e3174254cb53d953262b026d9631f94, the separate
external example `examples/wire-contracts` exercises typed Chat call,
result and fragment, Responses call identity with async/namespace wire
preservation, and Anthropic tool-use identity with opaque input and
extension preservation. Its JSON expectations are independent of the
inventory generator. These witness only the observed behaviors; do not
upgrade the broader AST ledger's typed coverage on this basis.
Responses namespace/async were extensions in that baseline. Shared
FunctionCall does not enforce the listed-item subtype's required id/status.
Anthropic ToolUseBlock shared the request-only cache_control field.
Tool-result and additional event DTO work is tracked separately. These
are historical findings, not permanent guarantees that gaps remain open.

Run:

    python3 scripts/wire-contract-inventory.py
    python3 scripts/test-wire-contract-inventory.py
    python3 scripts/wire-contract-inventory.py --openai-sdk /path/to/pinned/openai-python
    blood --frozen test wood.examples.wire_contracts --engine native
    blood --frozen build wood.examples.wire_contracts.wood_wire_contracts_smoke --release --emit cdylib --target wasm32-unknown-unknown -o target/wire-contracts.wasm
    wasmtime run --invoke wood_wire_contracts_smoke target/wire-contracts.wasm

Use `--write` after reviewing and intentionally updating the selected
contract source facts. Review the semantic diff; a changed signature,
discriminator, membership or equivalent-shape assertion is not a
marker-only update. No SDK or Python runtime dependency is added to
Wood packages.
