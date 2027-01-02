# Well-known value contracts: expiry

`wood.wkt` is a capability-free home for small, broadly reused **technical
value contracts**, not an application cache/runtime, generic utility dumping
ground, or a replacement for the Blood standard library. The first
implemented contract is an owned value with an explicit expiration.

## Reference semantics, not imported wire formats

- Blood 0.0.30's installed standard library signature (`std.time`) already
  distinguishes `Timestamp{ns:i64}`, `Instant{ns:u64}`, and
  `Duration{ns:i64}`. Reuse them. The ownership guide and standard generic
  sinks such as `std.Redacted.new` show explicit move-in, borrowing and
  move-out without implicit value duplication.
- [Protobuf Timestamp v31.1](https://github.com/protocolbuffers/protobuf/blob/v31.1/src/google/protobuf/timestamp.proto)
  (blob `fd0bc07d`) and [Duration v31.1](https://github.com/protocolbuffers/protobuf/blob/v31.1/src/google/protobuf/duration.proto)
  (blob `41f40c22`) separate physical UTC time from signed elapsed duration,
  with their own seconds/nanos wire ranges and JSON encodings.
- [Google common DateTime](https://github.com/googleapis/googleapis/blob/master/google/type/datetime.proto)
  (reviewed file blob `b81e4f47`) distinguishes civil calendar time, partial
  dates, offsets and time zones. That is not a monotonic deadline.
- Kubernetes apimachinery v0.34.0
  [Time](https://github.com/kubernetes/apimachinery/blob/v0.34.0/pkg/apis/meta/v1/time.go)
  (blob `0333cfdb`) and
  [Duration](https://github.com/kubernetes/apimachinery/blob/v0.34.0/pkg/apis/meta/v1/duration.go)
  (blob `a22b0787`) are explicit wire wrappers around their native time
  representations, not generic credential caches.

These are semantic/organization references only. No upstream code or wire
codec is imported. Blood's signed nanosecond wall range is narrower than the
Protobuf timestamp range; this package makes **no Protobuf, Google DateTime,
RFC3339 or Kubernetes JSON compatibility claim**. External wire DTOs and
codecs retain their own contracts. Do not invent a new date/time library when
the standard library suffices.

## Owned value, explicit deadline

`wood.wkt.Expiring<T>` holds a public owned `value:T` and `deadline:TimePoint`.
Construction transfers the value; reading the field is a normal Blood
borrow, not a clone. `into_value` transfers ownership back. The deadline
is Copy, but the generic record is deliberately not marked Copy: a payload
may own a string, collection or other confidential data. The precise
`wood.wkt.Expiring` entry in the lint affine allowlist records that choice;
it does not relax other lint rules. It is an
expiry record, not a loader, holder service, refresh scheduler, cache map,
credential store or persistence mechanism.

```blood
let deadline = wood.wkt.TimePoint.monotonic_seconds_after(100u64, 90u64)
let value = wood.wkt.Expiring.new("offline-token", deadline)
assert value.is_valid_at(.MonotonicSeconds{seconds:189u64})?
assert !value.is_valid_at(.MonotonicSeconds{seconds:190u64})?
```

Validity is strict: now must precede the deadline, and equality is expired.
The caller supplies the observation; the library does not read a clock.
The three disjoint `TimePoint` cases are:

- `Wall{at:std.time.Timestamp}`: signed native wall-clock nanoseconds.
- `Monotonic{at:std.time.Instant}`: unsigned native monotonic nanoseconds.
- `MonotonicSeconds{seconds:u64}`: explicit seconds-clock observations
  for existing provider clients. This preserves the full unsigned seconds
  range without converting it to nanoseconds.

Ordering different domains or units is a typed `DomainMismatch` error. A
monotonic point is meaningful only relative to the **same caller-owned clock
origin**; a tag cannot verify that two processes, machines or clock instances
share an origin. Do not persist or interchange monotonic deadlines across
clock origins. Wall and monotonic values cannot be implicitly converted.

The seconds TTL helper adds a caller-chosen lifetime, saturating at the
maximum representable tick on overflow. Saturation can only shorten the
representable lifetime. Zero TTL is immediately expired. Refresh skew is
caller policy, not part of the expiry value; native wall arithmetic remains
in `std.time`.

A pure value record cannot detect a clock that regresses across invocations.
For a local monotonic policy, callers retain the previous observation and
call `TimePoint.require_monotonic(previous,current)` explicitly. Equal ticks
are allowed, regression fails with `ClockMovedBackward`, wall-clock
observations are refused with `NotMonotonic`, and mixed domains fail with
`DomainMismatch`. The library stores no observation history. A wall-clock
expiry comparison intentionally does not promise monotonic progression.

`into_value` does not check expiry: it is ownership transfer, not proof of
freshness. There is no generic JSON or Show derivation that could
automatically serialize a payload or a process-local deadline. This is not
a secret container, zeroization mechanism or authorization guarantee.

## Provider integration

The existing `wood.api.wecom.client.Client` owns its static credential
scope, cache, monotonic seconds Clock, last observation and refresh skew.
Its private cached token now uses `Expiring<str>`. The client still rejects
lifetimes at or below its refresh skew, counts network latency against the
usable lifetime, invalidates on observed clock regression, evicts token
expiry business errors without replay and requires a caller-initiated next
request. Only the owned value/expiry arithmetic is reusable; no generic
cache or refresh behavior moves into WKT. The return path clones a token
once when necessary to retain the owned cache entry and return another
owned string. The independent WeCom schema and operations do not depend
on the client/WKT cache.

The package tests cover strict boundaries, distinct epochs/units, overflow,
zero lifetime, move-in/out and caller-owned rollback checks. The independent
`examples/wkt-expiring` consumer uses two different payload types and only
depends on `wood.wkt`; its Native test and freestanding export require no
clock or host service. The existing and new WeCom fixture tests retain the
static client behavior. No broader WKT catalog is introduced in this slice;
add other value types only when actual reuse or established contracts
justify them.
