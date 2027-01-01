# Optional native TLS fixture

Run `tools/tls-fixture/run.sh` after Wood's normal toolchain bootstrap
(or set `BLOOD_BIN` to an absolute pinned compiler path). Requires Clang
and LLD for Blood, Python 3 with TLS 1.3, and an OpenSSL command supporting
`req -addext`. The independent workspace and lock are intentional: the
main Wood workspace, portable packages and ordinary WASM CI do not need
the extra native archive. The test app refuses any non-loopback URL before
network work. Its CA and end-entity keys are disposable, generated locally
by the fixture, never production credentials.

The actual Blood release is 0.0.30, compiler b47e811c, official package
source commit c28f09053cb2fdabfd3bd6ee6aa8222ad3614309.
`blood pkg show tls.awslc` marks this first-party provider **early**.
The exact dependency lock pins the package hash and release tag; its
manifest pins the symbol-prefixed archive `anomalyco/awslc v5.19.0-1`,
including:

| Host archive | SHA-256 |
|---|---|
| linux-x64 | eca8d3abe9fdde789e2a13c6585b7289cbd0a63378c9756216a3efc41cf80597 |
| linux-arm64 | 8d3902b923943a9a4cf76be7bf098371cb8715a414f749769859d94f01a56699 |
| macos-arm64 | b9ff7f1cbf1bcceb60e4c78c48d214957379593a1989ffe4d21de87d210dc942 |

The verified Linux archive receipt and metadata identify upstream AWS-LC v5.19.0
commit 99ba05918ab9a80159d7404f8aefc2c21fb668ed, built as symbol-prefixed
static libraries, not an identified FIPS build. The provider manifest
also declares macOS x64, Windows x64, iOS device
and simulator arm64, and Android arm64 archives; this fixture has only
been verified on Linux x86_64. No WASM provider is implied. Initial
`blood pkg fetch` downloads/verifies the pinned archives; subsequent
frozen check/build must not alter the lock. A missing archive under
`--frozen` fails rather than using a substitute.

The fixture explicitly provides `tls.awslc.Sys, tls.awslc.Live` and
`http.ClientFetch`; no `tls.Unaudited`, cleartext fallback, redirect
middleware, system OpenSSL dependency by Blood, or retry layer.
The test's Python server negotiates TLS 1.3. It verifies:

- trusted CA and matching IP SAN yields real HTTP 200 and body;
- HTTP 307 remains 307, never follows Location;
- a wrong trust root and wrong SAN reject before a request reaches the
  HTTP handler;
- a TLS 1.2-only peer and cleartext URL fail closed;
- the strict client refuses loopback/private addresses, while the fixture
  explicitly opts into private literal loopback for the positive test;
- an externally addressed URL is refused before DNS or networking.

AWS-LC is maintained by AWS, and its upstream project documents testing
and formal verification of portions of the implementation
([source](https://github.com/aws/aws-lc)). Do not imply FIPS validation
of this specific distributed archive or an audit of Blood's early C
shim and protocol adapter. The pinned provider source uses explicit
peer verification, SAN-only hostname/IP validation, explicit trust
anchors and time, and TLS 1.3 minimum/maximum; foreign native code
executes with full process access despite Blood capability boundaries.
No production endpoint, user credentials, external HTTP request,
production TLS readiness or browser TLS claim is made by this fixture.

For eventual secure native composition, the application should use the
platform trust-root layer and strict
`http.ClientFetchConfig.default()` with `http.DnsLookup`, preserving
request ownership, cancellation, deadlines, no redirect or downgrade,
and authority validation. Private network policies and custom CA
configuration need explicit separate admission; this test deliberately
uses a scoped `std.sys.TlsRoots.Test` for the disposable CA and
`http.LiteralLookup` rather than changing production trust policy.

## End-to-end Wood Service over TLS

`just tls-test` runs both the low-level TLS fixture and the real service
contract fixture. `tools/tls-fixture/run-service.sh` stages the current
Wood JSON, req, HTTP, wire and Service source packages into a temporary
independent workspace, checks the same exact six locked dependencies,
and compiles an application using `wood.service.Runtime.Remote` and
`wood.req.Transport.DirectHttp`. Blood 0.0.30 rejects workspace members
outside the checkout, so the staging step deliberately copies the
actual package sources, then deletes the temporary workspace. It does
not download a version of Wood, add root capabilities, or change either
committed lock file.

The fixture uses a server-generated method name, changes it after the
binary is built, and checks that a fresh discovery and invocation return
an exact integer above JavaScript's safe range, Unicode and null. The
initial method is then absent and no POST is sent. Redirect and oversized
body responses fail without any second POST or redirect follow; mismatched
CA, SAN and cleartext are refused. The server records TLS1.3 and the
fixture-only authentication header for every admitted request. No
external host, real credential, or production trust policy is involved.
This validates the composition of the existing Wood abstractions with the
pinned provider, not production readiness of the early native FFI wrapper.
