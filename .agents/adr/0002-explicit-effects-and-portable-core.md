# ADR 0002 — Typed effects and portable core

Status: accepted, 2027-01-01.

Context: The initial reusable retry logic needs predictable bounded arithmetic and policy replacement, but no host authority. Native calls require CLI arguments and output; WASM needs a small scalar export.

Decision: define RetryBounds, RetryError and the pure bounded retry function in wood_core; expose RetryPolicy service, compose Standard at the application/WASM edge, and substitute a Test layer in tests. CLI caps Env/Stdio, dependency grants empty. Core caps/test_caps empty; WASM edge has named export only. No generic IoC container, external FFI import, database, GUI or AI dependency.

Consequences: shared logic executes natively and freestanding WASM. Portable code cannot acquire filesystem/network/stdio through this package. Future host adapters belong at explicit capability boundaries, and placement of state/dependencies requires an ADR when materially changed.
