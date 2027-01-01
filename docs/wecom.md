# WeCom: operation-first credentials and user lookup

The initial offline slice consists of three packages, all with no
intrinsic capabilities:

- `wood.api.wecom`: provider-native request and response contracts;
  authoritative JSON DOM, signed `errcode`, typed business rejection.
- `wood.api.wecom.operations`: direct GET declarations for
  `/cgi-bin/gettoken` and `/cgi-bin/user/get`, deterministic query encoding,
  typed response decoding through an injected `wood.req.Transport`.
- `wood.client.wecom`: optional, application-owned state with one credential
  scope, one cached access token, and an injected monotonic seconds `Clock`.
  Call operations directly when an application already manages credentials.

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
user operation**. A subsequent caller-initiated operation can obtain a new
token. Other business failures, HTTP failures, and transport errors return
without cache eviction or retry. Full provider-specific error taxonomy,
third-party applications, pagination, and live auth remain future work.

## Verification

The sibling native tests use fake credentials and deterministic transport
and clock layer replacements; cover escaped non-ASCII query data, signed
business status, missing/duplicate/wrong-type fields, extensions, optional
field presence, TTL boundary, explicit eviction, no transparent retry,
clock regression, and preflight invalid-input rejection.

The optional `wood.examples.wecom_wasm.wood_wecom_smoke` export tests
portable resolution and signed wire status in a freestanding wasm32 host.
It does not perform HTTP or browser access.
