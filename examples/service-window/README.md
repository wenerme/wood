# Typed service window example

A small, read-only `page/window` operation calculates a half-open page
window. It demonstrates the existing service infrastructure without
adding an application dependency or registering another production
woctl service.

- Input: `offset`, `limit`, `total` (unsigned 64-bit integers).
- Require `1 <= limit <= 1000` and `offset <= total`.
- Output: `start`, `end_exclusive`, `has_more`.
- `Input` and `Output` derive the pinned compiler's `std.Json` and
  `std.JsonSchema` with `@std.Json(deny_unknown_fields)`. The derived
  closed-object shapes and required fields are authoritative. The contract
  augments the existing derived integer properties with only the missing
  exact maxima and the application-specific limit minimum/`MAX_LIMIT`; the
  compiler-provided minimum of zero is preserved;
  independent golden schema strings verify the final shape and numeric lexemes.
- `read_window(input)` uses `wood.service.Runtime` through the normal typed
  validation/encoding boundary. It rejects invalid input before invoking
  the selected effect, decodes the returned closed DTO, and verifies
  cross-field invariants before exposing results. JSON Schema is descriptive,
  not assumed to be a runtime validator.
- The replaceable `Window` service is selected via Blood's native
  `provide`/layer model. The local dynamic adapter validates independently
  against malformed input or an incorrectly behaving typed implementation.
- The identical typed caller works with the existing `Runtime.Remote` and
  an in-memory Wode-shaped transport. Independent GET schema and POST call
  fixtures verify exact request bodies and equivalent operation descriptors,
  including the u64 boundary, unknown-field rejection and invalid output.
  No discovery is needed for an ordinary ungated invocation; discovery
  metadata never grants permissions.
- `Discovery.from_operations(page_schema())` publishes the local typed
  contract in Wode's operation-only discovery format. An independent
  Wode-shaped fixture verifies the exact tool schema, with no inferred service
  identity or principal binding; the same publication is checked by the
  native and freestanding WASM smoke.
- A separate incoming-call fixture uses `CallEnvelope.from_value` to admit
  an ordinary Wode payload, calls the pure `context_free_call()` projection,
  explicitly selects the local service layer, and checks the same typed
  operation's exact result. Identity-bearing ordinary and principal-bearing
  bound calls are rejected before a replacement service can execute.
  This is not a server authentication adapter; the host still owns
  authorization and requested-context interpretation.

A host may explicitly prepare the selected typed operation with
`wood.service.prepare_operation(page_schema(), "window", work_limit)` and
reuse its structural input/output receipts across independent requests.
The example obtains this receipt from a saved full portable operation
description (`Schema.operation_descriptions(.Full)` and
`Schema.from_operation_descriptions`) without another discovery. It checks
route-bound input and exact numeric output, but typed
decoder and domain invariants still run in the selected implementation.
The same prepared example confirms that an integral exponent token and a
cross-field-invalid request can pass structural validation and still fail
typed invocation.

Run with the pinned compiler installed:

```sh
blood --frozen test wood.examples.service_window --engine native
mkdir -p target
blood --frozen build wood.examples.service_window.main -o target/service-window
target/service-window                  # exit 0 on all shared fixture checks
blood --frozen build wood.examples.service_window.wood_service_window_smoke \
  -o target/service-window.wasm --emit cdylib --target wasm32-unknown-unknown
wasmtime run --invoke wood_service_window_smoke target/service-window.wasm
# expected: 1
```

Both builds use the same deterministic fixture function. Native tests
verify independent goldens, required and closed derived schema shapes, exact
request/result JSON, the `u64` edge without overflow, empty windows, malformed
input rejection before local execution or remote transport, and malformed or
semantically incorrect outputs. No network, credentials, I/O capability, or
runtime host imports are needed.

The same portable consumer imports an explicitly registered type's full
method declaration using `ServiceType.from_method_descriptions`, and imports
one standalone full operation with `Operation.from_description_value`.
The imported type ID is independent of the configured `page` instance;
the example type-checks concrete DTO values against its imported schemas
without selecting a Runtime. Both Native and freestanding WASM exercise
this fixture.
