# Auth: small open data domain

Initial source rationale; actual verification below. Pinned Blood c28f09053cb2fdabfd3bd6ee6aa8222ad3614309:
- pkg/mcp/oauth/token.blood blob add8ef8ff676dd6150bbc4f3604e71668598d74c, manual redacted Show for TokenSet and request credential fields.
- pkg/mcp/oauth/README.md blob 39cc9f8731e3e4e21495295e464f3c65c4d7359a, sans-I/O policy and secret display design.
- std/core.blood blob 8a5a09b19d4a39193859c96d1d4dbcdf6f8a754e, std.Show.
- std/crypto/secret.blood blob 1a4ef456d78417759ca75427a541db11314fefca:
  linear Secret<T>, explicit wipe, str is not Wipe; upstream itself warns
  EARLY PRE-ALPHA and UNAUDITED. Useful separately where a concrete
  cryptographic byte lifecycle requires it, not the current cloneable
  request-client text API. Do not claim protected memory, zeroization,
  constant-time comparison or absence of secret copies from ordinary str.
- Wode pinned 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
  packages/wener-client/src/alicloud/AliCloudClient.ts blob
  3ff296bee6fa9915bc0d16132e77162d2a3a7ef7,
  packages/wener-client/src/alicloud/request.ts blob
  1388b638aae5e00fe47dd5c3c0100892dca18142:
  established access-key ID/secret pair. No signing implementation ported.

wood.auth caps[] and no dependencies; private owned BearerToken and AccessKey
pair with deliberate borrowed reveal methods and constant manually
redacted std.Show. No generic closed credentials union, universal apply,
automatic JSON derivation, secret-provider service, caching, expiration,
storage, auth broker, sign operation, or credential lifecycle. Other types
(Basic/API key/provider-specific variants) should be introduced where
actual semantics and use justify; no unnecessary wrappers. AccessKey
contains only coherent ID/secret; optional session token and other fields
are provider-specific compositions. A returned value is not authorization.

Actual existing OpenAI endpoint uses BearerToken internally; raw-string
with_bearer stays source compatible and validates before allocation.
Typed with_bearer_token retains exact same provider-specific TLS and
token checks before binding, and the existing late injection design is
unchanged. Provider owns application; no credentials enter inspectable
declarative defaults. Existing WeCom credentials and query-token rules
remain provider-specific. Tests are synthetic and local only.
Independent consumer demonstrates provider-specific snapshot with session
metadata and redaction plus credential-free declaration. Native and WASM verification is recorded below.

## Actual scoped verification
Exact remote candidate 04c9747a401e50f5ccdb5511c468f53e8615837f tree
5547a803be7cac610fbfda8230ab0c92cfd38ea4 cloned into independent checkout.
Initial load was blocked by unrelated A4 test using file-private companion
layers. Coordinated A4 corrected managed.blood, managed_tests.blood,
client_tests.blood and README copied read-only into this isolated checkout;
git diff confirms only those four unrelated files differ from candidate.
No A2 source corrections were required. Frozen 5 deps, Blood0.0.30 scoped
wood.auth, wood.api.openai.client, wood.examples.auth_data_probe check
passed, lint 0, native6/6 uncached max1. Actual freestanding Wasmtime export
returned 1, imports0 raw66548 gzip24904 SHA256
4dbadae5e837b041741bea8e965ee1bc37624bafc925f55a0d74b552d146b6fb.
Native/WASM source digest verification passed. Manual constant Show methods
and nested Option redaction tested; no std.Json derives or serialization API
on shared credential values. Explicit reveal is a borrowed view, not a
serialization or universal application interface; ordinary str storage
still not a secure-memory guarantee. Exact full integration gate belongs
to root after all coordinated A lanes are assembled.
