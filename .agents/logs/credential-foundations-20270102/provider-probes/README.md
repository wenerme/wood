# Credential source / holder design probes

Pinned Blood 0.0.30. This scratch-only prototype does not change Wood
or propose a generic production package. All strings are inert fixture
labels, no real credentials, no network or filesystem capabilities.

Positive package: pure generic owned slot + borrowed getter,
pure trait and generic call, concrete named Secret effect, fixed
ownership layer, separate replaceable Store layer, explicit per-client
state and cache invalidation, and nonescaping callback with ambient service access and
locally handled typed failure. The tests verify fresh source lookup only on an
explicit client's cache miss and cache ownership across independent
clients. Expiry behavior belongs to the independent expiring-value lane;
this probe does not duplicate that policy.

Negative packages: stored capturing closure, stored effectful function,
trait effect methods, mutable layer capture, generic layer and generic
service. All six were independently refused by the pinned compiler. Exact
diagnostics are in evidence/.
Each package is independent and must never be included in the positive
workspace.

Run with an external cache and pinned compiler after benchmark release:

    (cd positive && blood check && blood lint && blood test --engine native)
    for d in negative/*; do (cd "$d" && blood check); done
    (cd positive && blood build probe.provider.wood_provider_probe -o ../evidence/provider.wasm --emit cdylib --target wasm32-unknown-unknown)
    wasmtime run --invoke wood_provider_probe evidence/provider.wasm

Check passes; native 3/3; lint one generic Slot advisory; all six
negative checks refuse as intended; actual Wasmtime returns 1,
12,847 bytes, no imports. See design.md for detailed conclusions.
