# WeCom: declarative operation and client credentials

The initial offline slice consists of three packages, all with no
intrinsic capabilities:

- `wood.api.wecom`: provider-native request and response contracts;
  authoritative JSON DOM, signed `errcode`, typed business rejection.
- `wood.api.wecom.operations`: direct GET declarations for
  `/cgi-bin/gettoken` and `/cgi-bin/user/get`, deterministic query encoding,
  typed response decoding through an injected `wood.req.Transport`.
- `wood.api.wecom.client`: optional, application-owned state with one credential
  scope, one cached access token and an injected monotonic seconds `Clock`; alternatively a caller-owned managed source.
  Call operations directly when an application already manages credentials.
  There is no dependency from the native schema back into the optional client.

This follows [go-wecom at 16c85f1b](https://github.com/wenerme/go-wecom/tree/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom):
`client.go` (GetToken, expiry), `client_contacts_user.go` (GetUser and response
visibility constraints), `dto.go` (signed errcode), and `token.go` /
`token_source.go` (reuse and early expiration). The provider documentation
links are [GetToken](https://developer.work.weixin.qq.com/document/path/91039),
[GetUser](https://developer.work.weixin.qq.com/document/path/90196), and
[error codes](https://developer.work.weixin.qq.com/document/path/90313).
Those official pages were attempted but were not reachable from the research
environment; endpoint and field details are based on the pinned Go source.
No live service or credentials were contacted.

The client API follows the explicit injection and business-response handling
in [go-wecom request.go](https://github.com/wenerme/go-wecom/blob/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom/request.go)
(blob `def7aabc`) and [client.go](https://github.com/wenerme/go-wecom/blob/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom/client.go)
(blob `547e9a2a`), and the declarative request escape hatch in
[Wode WecomCorpClient.ts](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/wecom/server/WecomCorpClient.ts).
The Blood client uses typed declarations and explicit service injection,
not the Go middleware or TypeScript class runtime.

## Contract and lifecycle

The operation defaults to the fixed HTTPS provider origin. A token request
uses `corpid` + `corpsecret`; a user lookup uses `access_token` + `userid`.
These values are escaped as query data; the request has no body. Neither
request logs credentials, inserts ambient auth, or retries. The acquisition
operation's replay classification is Unknown, and the user read is Idempotent
descriptively, not permission to retry. The supplied transport must not
redirect authenticated URLs to other origins; query strings, raw token
responses, and user profile data are sensitive and must not be logged or exposed.

Both decoders first require an HTTP 2xx response, then parse strict JSON,
then check that `errcode` exists and is a signed integer token. Nonzero codes
(including negative ones) return a typed business failure, distinct from
HTTP/transport errors; malformed envelopes do not succeed. Successful
token responses require nonempty token and positive expiry. Successful user
responses require a nonempty user identifier of at most 64 UTF-8 bytes. Optional
name/mobile/status/department are validated for the represented type when
present; absent/null/explicit zero are distinct. Other profile fields and
extensions remain in the original DOM, which preserves numeric tokens and
semantic JSON rather than whitespace. This is representative wire coverage,
not all WeCom directory endpoints or profile validation.

The cached client refreshes when the monotonic clock reaches the early-expiry
boundary (issued-request start + expires_in minus caller-chosen skew), never
extends validity by network latency, handles overflow conservatively, and
refuses too-short token lifetimes. Clock regression clears the cache and fails;
callers should use a consistent monotonic clock for the client's lifetime.
The cache has no persistent storage or secret serialization. It is deliberately
caller-owned and uses mutable access; concurrency/single-flight sharing is
not implemented. A new client is required for different credentials. An
explicit invalidate method is provided.

Error 40014 or 42001 evicts a cache entry **without replaying the failed
operation**, whether a typed operation or a direct declaration. A subsequent caller-initiated operation can obtain a new
token. Other business failures, HTTP failures, and transport errors return
without cache eviction or retry. Full provider-specific error taxonomy,
third-party applications, pagination, and live auth remain future work.

## Direct request escape hatch

For a JSON-envelope endpoint without a dedicated operation binding:

```blood
let declaration = wood.req.Declaration.get("/cgi-bin/department/get")
declaration.options.query = [.Set{name:"id",value:"42"}]
let result = c.request(declaration)?
```

The caller owns the mutable client and composes its Clock and Transport
services. `Client.request` resolves a declaration once, acquires/reuses
the same cached corporate access token as `get_user`, injects it as an
encoded query field, executes once, requires HTTP 2xx, then checks the
WeCom business envelope and returns the decoded JSON value (including
unknown fields). Other request options such as method, explicit body,
headers, timeout and metadata are preserved. The typed user method uses
the independent operation declaration and the same authenticated sender.

The provider wrapper deliberately has a narrower authority boundary than
generic `wood.req`: it only injects a corporate token into exact
`https://qyapi.weixin.qq.com/` requests, using API-relative or exact
same-origin absolute paths. It rejects base URL overrides, fragments,
caller edits or embedded URL spellings of corporate/suite/provider token
or credential query keys (case-insensitive), authority/authentication
headers and streaming before token acquisition. Ordinary embedded query
fields use req's decode/re-encode and merge rules; this client also refuses
residual percent-escaped **key** spellings to avoid multiply encoded key
ambiguity. Query values may contain arbitrary escaped text.
Call the independent req/operations APIs with explicitly managed credentials
for other origins, token types, raw/binary responses or streams. A supplied
transport still owns endpoint/redirect authorization; this wrapper does
not make an arbitrary transport trustworthy. It never retries, follows
redirects or logs token URLs.

## Verification

The sibling native tests use fake credentials and deterministic transport
and clock layer replacements; cover escaped non-ASCII query data, signed
business status, missing/duplicate/wrong-type fields, extensions, optional
field presence, TTL boundary, explicit eviction, no transparent retry,
clock regression, and preflight invalid-input rejection. Direct declarations
add offline relative and same-origin absolute GET/POST, body/query/header
preservation, rejection before token acquisition, cache sharing and
business-expiry eviction without replay.

The optional `wood.examples.wecom_wasm.wood_wecom_smoke` export tests
portable resolution and signed wire status in a freestanding wasm32 host.
It does not perform HTTP or browser access. A separate
`wood.examples.wecom_client_wasm.wood_wecom_client_smoke` imports the optional
client, uses only fixture transport/clock layers, and exercises initially
uncached direct auth (including token escaping) followed by a cache-sharing
typed lookup. Neither example depends on native HTTP.

## Externally managed credentials or tokens

The static `Client` remains the simple default. Its cached token now
uses the independent `wood.wkt.Expiring<T>` value with monotonic seconds;
refresh skew, rollback and invalidation are still WeCom client policy.
For an existing application-managed token, use the provider-specific
`ManagedClient.new(binding)` with an explicit `CredentialSource` layer.
It returns one complete `Credential.Corporate` snapshot or
`Credential.AccessToken` and does not require the original secret or a
Clock for the latter. Typed and direct routes share the same pre-auth
admission and sender. External expiry and persistence remain the source's
responsibility; no hidden retries or fallback. Credential Show is redacted.
See the [credential ownership guide](../pkg/api/wecom/client/README.md)
and independent [managed example](../examples/wecom-managed/main.blood).
