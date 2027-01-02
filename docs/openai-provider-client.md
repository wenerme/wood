# Optional OpenAI-compatible endpoint binding

Native schemas and declarative operations remain independently usable.
`wood.api.openai.client` is a small optional convenience for callers
that want an explicit endpoint and bearer configuration without
repeating authentication setup at each operation. It defines no new
OpenAI DTO, protocol codec, HTTP implementation or mandatory client
wrapper per operation. It is capability-free and depends on `wood.req` and the pure `wood.auth` values.

References reviewed: Wode
[OpenAiClient.ts](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/openai/OpenAiClient.ts)
(blob 8db1638718de81844a64ccc68a5494b67a5f33bb) and
[request.ts](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/openai/request.ts)
(blob aa7eccc62fcf90fb5827c6f97af65fc909a30b65);
go-req [Request.With, NewRequest and Do](https://github.com/wenerme/go-req/blob/master/request.go)
(inspected blob 8302c5111acfbdb1d3a3ce2ba87bb087f7064f92).
These establish the practical base URL, defaults and replaceable
transport pattern. Wood keeps declared requests inspectable and
separates credentials from them instead of copying ambient fetch
configuration or dynamic Go option hooks.

## Direct workflow

For a configured OpenAI-compatible endpoint (explicit API path prefix):

    let endpoint = wood.api.openai.client.Endpoint.new("https://offline.example.test/v1")?
    let endpoint = wood.api.openai.client.Endpoint.with_bearer(move endpoint, "fixture-only")?
    let client = endpoint.client() // no credential in default options
    let request = wood.api.openai.operations.prepare_typed_chat(client, wood.req.Options.new(), input)?
    let declaration = endpoint.bind(move request)?
    // Inspect declaration.as_request(), or recover its credential-free
    // wood.req.Request via Declaration.into_request.
    let raw = endpoint.execute(declaration)? // needs explicit wood.req.Transport
    let outcome = wood.api.openai.operations.decode_typed_chat(raw)

For an arbitrary provider endpoint that does not yet have an Operation,
use the direct escape hatch with an ordinary declaration:

    let raw = endpoint.request(wood.req.Declaration.get("models"))?

An absolute URL under the same configured base is supported; an unrelated
authority or call-level base override is refused before transport effects.
The direct path reuses the same resolver, bound declaration and late
credential injection, not a parallel execution implementation.
For streaming direct requests, set the ordinary declaration's
response_format to Stream and call `endpoint.stream_request(declaration)`.

Typed Responses operations and ordinary wood.req declarations share
the same declaration binding. For an inspectable streaming request, call
`endpoint.stream(declaration)` with an explicit StreamTransport and
StreamSink. It delivers the raw stream and applies no collector or
buffer policy. The actual provider-specific decoding is still a
separate reusable operation.

## Boundaries

- Configure the exact base URL, including version/path prefix; relative
  endpoints or userinfo are invalid under existing req base validation.
  The endpoint constructor uses the same pure resolver and normalization.
- Bearer configuration is explicit and TLS-only, bounded to the RFC 6750
  token alphabet and a maximum of 8192 bytes. No environment reads,
  credential discovery, logging, refresh, or real credentials in tests.
- An ordinary resolved request remains public and editable. Binding
  normalizes header names, rejects authorization, proxy-authorization
  and Host supplied through the declaration, checks the configured base
  boundary and rejects raw fragments, control/whitespace/backslashes
  and obvious URL path-dot normalization escapes. Different authority,
  port, scheme or configured path prefix is refused, not silently
  redirected. The binding does not claim that an origin's server
  routes/decodes paths in any particular way.
- The sealed Declaration has an inspectable borrowed request and can be
  converted into an ordinary credential-free request. Executing through
  an Endpoint with a different configured base fails before any effect.
  The bearer is appended only to the execution copy after checking
  endpoint and response mode; the declaration never contains it.
- Each explicit buffered or streaming call invokes the appropriate
  supplied transport once. There is no automatic retry, redirect,
  status conversion, or re-execution. A 3xx response is returned raw
  (including Location); a separate caller decision would be required
  to issue any different request. Custom transports must honor the
  existing direct transport contract and not install redirect/retry
  middleware. No library can force an untrusted transport implementation
  to behave correctly.
- Consumers needing a different auth scheme or their own policy can
  continue using the original operation and wood.req directly.

`examples/openai-provider-direct` independently exercises the public
package with a synthetic bearer, ordinary relative and absolute models
requests, typed Chat request/response with exact raw HTTP metadata, and
typed and direct Responses streaming requests with incremental output. It proves one effect per
explicit send, no redirect follow, wrong-mode refusal and cross-endpoint
refusal, while the package tests cover URL/header binding and invalid
bearer configuration. No live provider or paid request is used.

A caller may also construct a `wood.auth.BearerToken` and transfer it to `Endpoint.with_bearer_token`; the original string convenience and provider-specific TLS/validation checks are retained. See [credential values](auth.md).
