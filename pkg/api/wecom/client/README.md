# WeCom client credential ownership

The corporate client has independent static and caller-managed paths.
Both use `wood.api.wecom.operations`, the ordinary request resolver, and
the same admitted HTTP/business response handling; neither retries a
request or follows a provider selected by inference.

For simple local use, `Client.new(TokenRequest{corpid,corpsecret}, skew)`
owns a small per-instance token and monotonic expiry deadline. It needs
`Clock` and an injected `wood.req.Transport`; expiry, clock rollback,
network latency, invalidation and business token rejection remain
explicit. A stale token is not reused after a failed refresh.

For applications that already own token lifecycle, use
`ManagedClient.new(binding)` (an explicit, caller-defined key). Its only
credential effect is `CredentialSource.resolve(binding)`:

- `Credential.AccessToken{token}`: the source supplies a currently usable
  corporate API token, without needing a corporate secret or Clock in the
  client. The source owns expiry validation, refresh, invalidation and
  persistence. An expired or unavailable source returns a fixed
  `CredentialError`; the client does not fall back to a stale token.
- `Credential.Corporate{request:TokenRequest{corpid,corpsecret}}`: both
  fields come from one coherent snapshot, not independent provider calls.
  This form makes one gettoken operation immediately followed by one API
  request after successful token decoding. It intentionally does not
  create a second token cache or claim a local deadline without a Clock.
  For repeated calls, prefer a source that returns an externally managed
  token instead.

The source is only consulted after typed input validation, declared URL
and query admission, exact corporate HTTPS origin verification and
authority-header checks. It is called once per explicitly admitted
operation, with the exact instance binding. Binding names are opaque,
case-sensitive, bounded identifiers, not provider-selected secrets. A
layer implementation must independently resolve its own bindings; nothing
is stored in a global registry.

Externally managed source failures, including `Expired`, stop before any
API transport. Empty/control-containing token strings are refused. WeCom
business errors such as 40014 or 42001 are returned unchanged, with no
automatic retry or provider mutation; the application owning the source
decides whether to invalidate/refresh after failure. A subsequent explicit
request resolves a new snapshot. No credential is serialized by this
library's provider contract. Ordinary `std.Show` on either credential
snapshot variant emits only `Credential(<redacted>)`; explicit access
for wire encoding or transport remains the caller's responsibility.

An independent offline consumer is in `examples/wecom-managed`: it
composes a fixture token source and a fixture transport, calls the same
typed method using no corporate secret or Clock, and can run natively
or as a freestanding WebAssembly export. The in-package tests also
exercise direct declarations, multi-binding isolation, pre-admission,
coherent corporate token acquisition, source failures and stale rejection
followed by an explicit new request.

## References

Wode revision
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`:
[`ValueHolder.ts`](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/ValueHolder.ts)
(read-only or mutable holder),
[`ExpiryValue.ts`](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/ExpiryValue.ts)
(externally supplied expiry holder / loader), and
[`WecomCorpClient.ts`](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/wecom/server/WecomCorpClient.ts)
(provider-resolved credentials before request execution). The Blood API
uses narrower explicit service effects rather than Wode's dynamic holder
detection, asynchronous cache wrapper and token placeholder mutation.
