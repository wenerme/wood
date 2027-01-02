# Credential source design: pinned research and compiler probes

## Wode actual behavior

Reference Wode 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d:

- packages/wener-client/src/ValueHolder.ts, blob abe4d09b27104cbf50692fb34804b851b35d50d1:
  ValueHolder<T> has get/set returning MaybePromise; ReadonlyValueHolder
  only get; MaybeValueHolder permits static value or read-only holder.
  getValue knows duck-typed get; it does not require set.
- packages/wener-client/src/ExpiryValue.ts, blob e56f1b1a7e5129bdbe86a046ab9070f814ead7e5:
  ExpiryValue<T> is value/deadline data; ExpiryValueHolder adds
  get/getExpiryValue, a lazy cached Promise, loader, optional onLoad
  replacement, isExpired (30 seconds early by default), loader factory
  and existing-holder bypass.
- packages/wener-client/src/server/createFileExpiryValue.ts, blob 8282022ba28549deaf0c3a326b2a8366a17f65d4:
  explicitly selected persistence adapter reads JSON, checks wall-clock
  expiry and writes on refresh. Filesystem ownership, mode, atomic
  replacement, locking, stale writers and failure semantics must be
  explicit for real credentials; do not indiscriminately persist secrets.
- packages/wener-client/src/wecom/server/WecomCorpClient.ts, blob f09fc9f252bd417ada4df7d34c5615a9f8a52b1b:
  constructor accepts static or read-only holder corpSecret; access-token,
  JS-ticket and agent-ticket have independent expiry holders. Direct
  request method injects specific auth preset, resolves values at use,
  and typed provider methods wrap it. This behavior matters more than
  re-creating every TypeScript runtime object.

Read-only source, mutable store, expiry policy, refresh execution and
provider-specific request authentication are separate responsibilities.
A cached Promise is not a cross-process lease or a singleflight proof.
Failed refresh, identity rotation and time regression need deliberate
semantics.

## Blood 0.0.30 constraints and advantages

Pinned upstream c28f09053cb2fdabfd3bd6ee6aa8222ad3614309:

- docs/guide/effects.md (00ebcec7cf58df64379f5cc06029382d56a3a3b5):
  needs references services/composite layers; fails carries typed errors.
  Layers own or borrow constructor state, not capture mutable borrows.
  Composition roots provide layers. Inline callback literals inherit
  caller effects and compatible callbacks can forward failures. Stored
  functions cannot capture, need services, or fail. Traits and impl
  methods are pure (concrete failures possible), so they cannot be an
  external I/O provider.
- docs/guide/ownership.md (72ec0a8dcc7766ac52b6b61515e6923e497cf89d):
  read views tied to owner, read/mut/move explicit, clone duplicates.
  A mutable reference is not a persistent dynamically dispatched holder.
- skills/blood/references/language.md (c47637e27562070ced530e7486f3f9369d1e63a4):
  scoped layer ownership and teardown; Shared<Mutex<T>> layer state
  may release automatically in supported cases. Sharing does not
  imply independent clients use one cache or establish singleflight.
- docs/guide/traps.md (d6b7eecff66ca83b168e0dfe58ffa7a2dfc87385):
  no dyn, associated types or generic trait methods. Use closed enums,
  static generics or services/layers.
- pkg/ui/field/offsets.blood (fc4ecc279f369b8343b7e899321b2b019da7085a)
  explicitly notes lack of generic layers. Generic service syntax and
  lowering therefore require actual compiler probes, not assumptions.

Pinned MCP OAuth pkg/mcp/oauth/README.md
39cc9f8731e3e4e21495295e464f3c65c4d7359a and token.blood
add8ef8ff676dd6150bbc4f3604e71668598d74c: pure helpers accept
explicit timestamps and entropy; TokenSet, TokenKey (issuer + resource),
TokenPolicy and token_action express deterministic lifecycle.
Secret-bearing Show is manually redacted, refresh/expiry absence
preserved. The downstream conformance driver explicitly composes
http.Client and randomness. No universal token holder or storage
service is required. Do not treat upstream pre-alpha unaudited
cryptography/TLS or the conformance harness as production guidance.

## Design choice and API ergonomics

Keep the static constructor ergonomic:

    let client = wood.api.wecom.client.Client.new(credentials, skew)
    client.get_user(input)?

For actual external credential rotation, use a named domain effect
with explicit key/identity and typed failures:

    service CorpSecret { fn get(corp_id: str) -> str fails { Error }; }
    layer CorpSecret.Fixed(move secret: str): CorpSecret { ... }
    layer CorpSecret.FromVault(...) : CorpSecret needs { ... } { ... }

This is illustrative, not an implemented Wood API. The root provides
the source. There is no ambient default global credential registry.
Distinct identities receive distinct keys; provider policy still
binds exact endpoint scope.

Example dynamic path concept:

    provide { CorpSecret.FromVault(...), Clock, Transport } {
        let client = ... // provider-id and owned per-client cache
        client.get_user(input)?
    }

The static constructor need not become awkward merely to add a
dynamic source. Existing WeCom local state remains a direct path.
A dynamic client should reuse the same refresh and direct-request
execution boundaries, and fetch a secret only at cache miss/refresh.
Separate service-backed construction is preferable to making
dynamic wiring a mandatory tax on static use. Exact provider-backed
Client API belongs to A4 lane.

Alternatives:
- Pure struct/Option is preferred for application-owned state;
  typed borrow or move; no provider wrapper required.
- Generic pure storage slot may be useful for a real repeated
  owned-data contract, but not effectful source. Start with fields,
  Option and native operations.
- Pure trait/generic call gives static polymorphism over pure data;
  it cannot implicitly fetch from vault/filesystem/HTTP.
- Nonescaping callback can be ergonomic for one operation and
  inherit ambient caller services, but is not a long-lived provider
  field. The pinned compiler requires concrete failures to be handled
  within this callback; an open forwarded failure row is refused at
  the concrete call site. For configure-once reuse choose named service/layer.
- Named read service expresses a domain source. Mutable storage is
  separate, only where justified: identity-scoped load/save,
  explicit deadline, failure and transaction/generation semantics
  where concurrent refresh matters.
- Explicit state owns one client's cache/monotonic policy; use a
  focused Expiring<T> datum if proven useful, no cache framework.
- Shared state can use local Shared/Mutex and explicit synchronization.
  No singleflight, durability or cross-process coordination merely
  by sharing a struct.

The isolated compiler probes distinguish supported native mechanics
from hypothesized unsupported broad abstractions. No generic
wood.value service/holder, runtime registry, or arbitrary common
credential cache is a prerequisite for provider clients.

## Verified compiler evidence (Blood 0.0.30 #b47e811c)

- `blood check` succeeds; `blood lint` emits one advisory for the
  experiment's generic affine Slot (unmarked_copy), no errors.
- Uncached native test: 3/3 passed. Pure generic Slot, generic view
  borrowing, pure trait/generic dispatch, moved-value named layer,
  composed concrete keyed service layers, explicit client cache and
  Shared/Mutex observation all ran successfully.
- Scoped cache fixture verifies zero source reads before first use,
  two repeated gets produce one source read, explicit invalidation
  observes changed value, and a second independent client triggers
  a separate read. These are sequential observations, not concurrency,
  durability, singleflight, or real secret-management tests.
- Nonescaping callback succeeds with ambient Secret service and
  handles its typed failure inside the callback. The documented
  `fails E` generic forwarding helper itself admits, but at the tested
  concrete caller `let read=use_source() {Secret.get("fixture")?}`
  compiler refused `unhandled_failure` (open forwarded row cannot be
  caught exhaustively or listed in a fails clause here). Keep local
  callbacks infallible at their boundary or call named service directly.
- Six isolated negative checks all exit 1. Generic service and generic
  layer syntax rejected at '<'; layer mut capture rejected
  `layer_captures_borrow`; stored capturing closure rejected
  `unsupported closure`; effectful stored fn rejected
  `second_class_closure`; trait needs rejected `old_syntax` with
  explicitly pure-trait guidance. Exact diagnostics in evidence/.
- Portable probe built with pinned toolchain as
  `wasm32-unknown-unknown --emit cdylib`. Wasmtime actual invocation
  of `wood_provider_probe` returned 1, exercising scoped concrete
  provider composition and explicit cache invalidation, 12,847 bytes
  with zero imports. This is a
  freestanding offline fixture, not evidence for host IO or live auth.
