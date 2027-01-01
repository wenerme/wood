# Typed service window example

A small, read-only `page/window` operation calculates a half-open page
window. It demonstrates the existing service infrastructure without
adding an application dependency or registering another production
woctl service.

- Input: `offset`, `limit`, `total` (unsigned 64-bit integers).
- Require `1 <= limit <= 1000` and `offset <= total`.
- Output: `start`, `end_exclusive`, `has_more`.
- Unknown local input fields are rejected. Exact numeric tokens are retained.
- The output JSON Schema is authored independently with
  `wood.jsonschema` construction helpers; it is not derived from the
  output struct. Its closed object and numeric ranges describe the wire
  shape. Cross-field semantics are explicitly enforced by the dynamic
  adapter, not assumed from a JSON Schema validator.
- The replaceable `Window` service is selected via Blood's native
  `provide`/layer model; a badly behaving typed implementation fails
  before its output is returned. The dynamic call never performs discovery
  or grants permissions from metadata.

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

Both builds use the same deterministic fixture function. The native tests
separately verify exact authored schema and request/result JSON, the
`u64` edge without overflow, empty windows, input rejection before a
sentinel service can execute, and invalid typed output from an injected
replacement. No network, credentials, I/O capability, or runtime host
imports are needed.
