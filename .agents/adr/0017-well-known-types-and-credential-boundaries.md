# ADR 0017 — Well-known types, open credentials, lightweight provider clients

Status: accepted; first implementation workstreams under verification.

Keep `wood.wkt` a small portable collection of well-defined cross-domain
data structures rather than an alias for common/utils/core. Admit a concept
only when its semantics are stable, useful across unrelated domains,
minimal in dependencies, and lack a more natural owner. Prefer std types,
pure constructors and explicit inputs. Do not duplicate HTTP fields,
JSON objects, pagination contracts or business identifiers merely because
their struct shapes look alike. Internal experimental sharing remains
`internal/common`; business-level contracts remain in `wood.fnd`.

Initial priority is an owned expiring value with explicit time domain and
units, borrowing access, no hidden clock. Absolute timestamps and monotonic
deadlines are distinct. Preserve WeCom's monotonic-second contract,
exclusive expiry, checked/saturating arithmetic and rollback policy;
a common expiring value must not silently convert this into wall time.
Refresh skew, cache and invalidation policy are not WKT responsibilities.

`wood.auth` owns only demonstrably useful common credential values. Provider
credential types remain open and independently modeled; do not define a
universal closed enum, generic authentication apply(), or a global
credential manager. Resolve coupled fields as a coherent value, not
independent lookups that may mix generations. Redact ordinary Show and
error output, do not derive unrestricted serialization for secret material.
Explicit reveal or provider application is distinct from safe inspection.
Do not claim memory zeroization from redaction alone.

Clients consume credentials; providers resolve credentials; applications
control lifecycle. Simple static clients remain easy to construct.
External sources may own rotation, persistence, temporary credential snapshots
or current access tokens. A WeCom externally supplied token must not require
corp secret or an unrelated clock/cache service. Both typed and generic
requests share admission, auth injection and provider response handling.
Reject invalid destinations/headers before resolving credentials; no hidden
retry/fallback. A failed request must not invalidate a newer credential
generation without an explicit ownership contract. Prefer direct Blood
values and named services/layers; only introduce generic value abstractions
after actual pinned compiler evidence and meaningful reusable ergonomics.

Provider clients already colocate under `wood.api.<provider>.client`.
They may also encapsulate useful externally verified version detection,
representation compatibility, pagination, optimistic preconditions and
readback evidence. Keep pure adapters portable. Do not confuse resource
missing with entire endpoint capability missing, silently downgrade a lossy
view, retry a write without replay authority, or claim concurrent-write
guarantees a remote API does not provide.

Source migration is deliberately allowed for early repository-owned
experimental APIs, with all consumers, tests, examples, generated artifacts
and docs migrated together. External wire/persisted formats, upstream API
versions, distributed consumers and stable woctl behavior remain explicit
compatibility obligations. Do not accumulate permanent aliases for
unjustified experimental APIs.
