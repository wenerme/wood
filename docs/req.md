# Declarative requests

`wood.req` has no capabilities or external dependencies; it uses the portable wood.json package for strict body and response handling. Request declaration and resolution are pure; execution is an explicit service supplied by the application. HTTP is not required to describe an operation. The package's offline fixture layers demonstrate actual effect substitution.

## Provenance and scope

- [go-req request.go](https://github.com/wenerme/go-req/blob/5bff1aa58f32930b0813729ada65f8ae631650e5/request.go) (`With`, `Reconcile`, `NewRequest`, `Do`, `Fetch`) and [hooks.go](https://github.com/wenerme/go-req/blob/5bff1aa58f32930b0813729ada65f8ae631650e5/hooks.go): reuse defaults, resolve the operation before execution, separate encoding and decoding. Wood replaces dynamic options and reverse-priority hooks with typed ordered edits and explicit execution.
- [go-wecom client.go](https://github.com/wenerme/go-wecom/blob/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom/client.go), [request.go](https://github.com/wenerme/go-wecom/blob/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom/request.go), [options.go](https://github.com/wenerme/go-wecom/blob/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom/options.go), and [client_user.go](https://github.com/wenerme/go-wecom/blob/16c85f1beb80b1f9fc54dfa1c86eb7563f3b4962/wecom/client_user.go): token injection and business-level JSON errors belong in the provider client, not the transport.
- [Wode fetch](https://github.com/wenerme/wode/tree/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-utils/src/fetch): injected fetch and request/response customization separate portable declaration from platform behavior. Unlike the optional `createFetchWithRetry` convenience, Wood's initial executor never retries implicitly.

## Ordinary requests

Named operations are useful for stable protocol definitions and typed client
bindings, not a prerequisite for an HTTP request. Construct a portable direct
declaration with the same defaults and typed edits:

```blood
let client=wood.req.Client.new("https://example.test/api/v1/")
client.defaults.headers=[.Set{name:"Accept",value:"application/json"}]
let declaration=wood.req.Declaration.get("/models/")
declaration.options.query=[.Set{name:"limit",value:"10"}]
declaration.response_format=.Json
let request=declaration.resolve(client)?
// GET https://example.test/api/v1/models/?limit=10
// execute(request)? only inside a caller-selected Transport layer
```

`Declaration.new(url)` inherits a default method or falls back to GET;
`get(url)`, `post(url)` and `with_method(method,url)` explicitly set it. JSON, form and raw bodies,
ordered header/query edits, timeout and response format use existing
`Options`. For an absolute URL use `Client.empty()` if no defaults are
needed. A leading slash is API-base-relative (as in go-req's Reconcile),
not an origin-root reset. A declaration's trailing slash is preserved;
an empty declaration targets the normalized base. Absolute HTTP(S) URLs
replace the entire base/path, including an explicit call-level base override.
Ordinary relative and absolute paths accept RFC 3986 path characters
(unreserved, sub-delimiters, `:`, `@`), so e.g.
`/models/gemini:generateContent` needs no named operation. Existing
percent escapes retain their encoded meaning (hex digits become uppercase);
raw Unicode is UTF-8 percent encoded. Raw reserved path characters and
their percent-escaped counterparts remain distinct. Reject fragments,
userinfo, empty interior path segments, literal or percent-decoded
dot segments, malformed escapes or UTF-8, raw space/backslash, control
characters, and encoded slash, backslash or percent (including multiply
escaped forms) rather than guessing server normalization. The latter
three are a deliberate direct-URL admission limit; explicit named
operation parameters still encode arbitrary dynamic data as one segment.
The configured API base path itself retains its earlier static unreserved
subset. There is no general URI reference resolver or DNS interpretation.

The pinned Blood toolchain's [std.url](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/std/url.blood)
provides strict `decode_segment` and `next_param` helpers used here.
[Its parse/resolve implementation](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/std/url/parse.blood)
uses WHATWG origin-root resolution, path dot/backslash normalization and
host canonicalization. Those are useful for general URLs but do not preserve
our API-base concatenation and explicit credential origin spelling. Even
the strict borrowed `parse_view` gives "/" for an absent authority path
and accepts additional host forms; Wood retains its narrower authority
admission policy and the distinction between empty and slash-only paths.

A URL may include a query
(e.g. `/models?tag=a&tag=b`). The first occurrence of each decoded key
replaces all inherited values for that key; repeated occurrences append
in URL order. Explicit call-level query edits apply last and can append,
replace or remove. As in go-req's form-style ParseQuery, `+` means space,
percent escapes decode to UTF-8, and a bare key means an empty string.
Empty pairs are omitted. Invalid escapes, invalid UTF-8, raw fragments,
raw semicolon separators and raw controls fail before transport. Re-encoding
normalizes query spaces to %20 and uses uppercase escapes. This provides
semantic query composition, not byte-for-byte preservation of query text.
Provider-specific clients may prohibit embedded query entirely, especially
for generated authentication values. Use named operation parameters when
a path value must remain one escaped component. This is not a general-purpose URL parser.

**Origin boundary:** Neither direct declarations nor the named-operation
resolver inherit client headers, query values or bodies when a request
changes the bound HTTP(S) origin, or the original client origin is absent or
invalid. This covers custom credential header names, cookies, signed query
parameters and inherited body data without guessing sensitive names. ASCII
host case and explicit default ports are equivalent; schemes, nondefault
ports and other host spellings are compared separately. Explicit *call-level*
wire data remains caller-owned and can be supplied for the new origin.
Timeout, method and local metadata defaults may still inherit. No DNS,
redirect, endpoint authorization or provider credential inference is implied.
A provider client may enforce a tighter fixed-origin/path policy before
injecting its explicit credentials. Resolved direct requests carry the local
trace label `request` and an Unknown replay hint; neither is authorization.

### Before and after

A named operation is still useful for a contractual endpoint:

```blood
let client = wood.req.Client.new("https://example.test/api/v1")
let operation = wood.req.Operation {
    id: "models.list",
    method: .Some("GET"),
    path: [.Literal{value:"models"}],
    response_format: .Bytes,
    replay: .Idempotent,
}
let request = wood.req.resolve(client, operation, wood.req.Options.new(), [])?
```

For an ordinary GET, only the URL and chosen defaults are needed:

```blood
let client = wood.req.Client.new("https://example.test/api/v1")
let request = wood.req.Declaration.get("/models").resolve(client)?
```

The latter intentionally has an Unknown replay classification rather
than claiming idempotency. Both can be inspected and executed through
the same injected transport. The independently imported
`examples/req-declaration` exercises JSON POST, raw response bytes, Unicode
query encoding, and a streaming cancellation without a named operation.

## Resolution

`Operation` declares id, optional method, path segments, response format and replay hint. `Client.defaults` and per-call `Options` hold `std.FieldPatch` fields and ordered multivalue edits. `resolve(client, operation, options, parameters)` is deterministic, does not consume the defaults, and produces an owned request:

1. Resolve optional base URL, timeout and body from client defaults then operation options. `Unchanged` inherits, `Clear` removes, `Set` preserves even an empty or zero value. Method precedence is GET, client default, operation declaration, then call override; a cleared method resets to GET. A changed method downgrades the replay hint to Unknown.
2. Resolve ordered path segments; each parameter is escaped as one UTF-8 URL component. Duplicate, missing and unexpected bindings fail. Empty and dot segments fail, as do path controls. For a terminal resource custom method (see [AIP-136](https://google.aip.dev/136)), declare `PathSegment.CustomVerb{name,verb}`: the dynamic resource ID is encoded as exactly one component, followed by a literal colon and declaration-owned ASCII lower-camel verb. Empty or malformed verbs and non-terminal custom verbs fail. Ordinary literal/parameter escaping is unchanged; no raw URL-path bypass is introduced. The supported base URL is deliberately limited to absolute HTTP(S), a DNS/IPv4-style authority with optional numeric port, and an unreserved static path. No URL credentials, fragments, query, percent-encoded base path, IPv6 or general URL parsing are provided. This checks syntax within that subset, not network authorization or DNS resolution.
3. Apply query edits in declaration order, first origin-bound defaults then call options. `Set` removes every matching value then appends one, `Append` adds another, `Remove` removes every match. Query and metadata names are case-sensitive, headers case-insensitive and lowercased. Repeated values preserve order. Query UTF-8 component encoding uses `%20` for spaces; form encoding uses `+`.
4. Encode the final selected JSON, form or raw bytes; inherited body and headers apply only within the bound origin. A manually assembled malformed JSON DOM is rejected before encoding, not silently replaced with null. A missing body differs from a zero-length present body. JSON and form content types are derived before applying explicit header edits; callers may override or remove them. Header token names and values are validated against control characters.
5. Return `Request` with fully resolved URL, method, headers, body, timeout, metadata and operation hints. There is no attached stream handle or hidden credential.

Authentication/signing may be done by the caller, optional provider client or adapter after resolution and before transport; response policy and business errors belong in direct operation codecs or an optional provider client. A dedicated provider client is not required for operation execution. `execute` calls `Transport.send` once. `Response` holds HTTP status, repeated headers and raw body; `require_success` and `decode_json` are explicit independent operations. JSON decoding uses wood.json strict parsing and distinguishes malformed UTF-8 from JSON syntax errors; the standard validation parse precedes the DOM decode. A timeout is a declared value until a concrete transport enforces it. The optional native HTTP layer below enforces its positive default or explicit override.

## Streaming

`execute` refuses streaming response declarations instead of silently buffering. `StreamTransport.stream` operates against an injected `StreamSink` (the concrete layer declares that need). The sink first accepts the response head and then sequential byte chunks. A false result requests cancellation; transport implementations must stop delivering data and release response resources before returning `Cancelled`. The sink supplies synchronous backpressure (the next chunk cannot be delivered before the callback returns), not an asynchronous stream runtime. Offline tests prove cancellation propagation and that no further fixture steps run, not resource cleanup by a real HTTP implementation. Protocol-specific framing, terminal events, partial stream errors and final collection belong in higher layers.

## Native buffered adapter

The host-only `wood.req.http` package implements `wood.req.Transport.DirectHttp(max_response_bytes,default_timeout_ms)` around the pinned official bare Blood `http.Client`. It respects status/body/header order, preserves repeated header values and raw body bytes, reports non-UTF8 response header bytes instead of silently normalizing them, and refuses URL fragments, transport-owned framing headers, unsupported methods, and literal-non-loopback HTTP. The transport converts upstream error details to static typed diagnostics (no URL, credential, or body disclosure). Positive timeouts apply to each supported phase; no auto redirects/retry wrappers. The native woctl app uses a bare ClientFetch and tls.Disabled for explicit loopback-only profiles, not production HTTPS. See [woctl](woctl.md).

Stub tests check exactly one request, preserved 307 and repeated cookies, timeout/cancellation mapping, body ceiling and resource close, invalid requests rejected before the client. The native executable also runs a real loopback fixture: server-only methods created and changed after compilation, unchanged binary hash, dynamic schema/call, large integers, host authorization, no fallback or redirects, and oversize body rejection. Both transport and application scenarios are distinct from the earlier mock-only protocol check.

The optional DirectHttpStream uses a bare incremental http.Client and an explicit positive total byte cap; ClientFetch buffers in open and is not suitable. Localhost fixture verifies truly incremental response delivery, bounded cancellation and cleanup. See [host adapter](../pkg/req/http/README.md).

## Ownership and later work

Portable request fields do not buffer a streaming request body or own a live socket. The host-only buffered and incremental response HTTP adapters are implemented. Audited production TLS, redirect policy options, multipart, streaming request bodies, independent cookie jar, generic typed operation bindings, signing/retry/replay store, metrics and logging remain separate work. A cookie header may be declared explicitly. Transport and signing implementations must validate target authorization, own scoped resources, observe cancellation/timeouts, avoid secret leaks, and implement backpressure. A replay policy is a hint, never authority to retry; retry must account for idempotency, replayable bodies, previously emitted stream data and potential duplicate billing.

The pinned Blood 0.0.30 compiler validated the standalone package using `blood --frozen check --all-errors`, `blood --frozen lint`, `blood --frozen test`: seven native tests, all passing, including ordered composition, explicit zero/empty presence behavior, large JSON integer lexical fidelity, invalid path/header checks, mock transport, distinct decode/status errors and consumer cancellation. Native HTTP is available through the optional dependency boundary above, while actual browser Fetch/HTTP stream transport remains separate from the portable core.
