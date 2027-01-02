# Optional native HTTP transport

`wood.req.http` stays separate from the portable, capability-free
`wood.req` contracts. An application chooses its native client and network
policy. No credentials or TLS trust policy are selected by this adapter.

- `wood.req.Transport.DirectHttp(max_response_bytes,timeout_ms)` is buffered.
- `wood.req.StreamTransport.DirectHttpStream(max_total_bytes,timeout_ms)`
  requires `wood.req.StreamSink` and a bare incremental official
  `http.Client`. Use `http.Client.Reactor` or `http.Client.Live` for
  incremental response bodies. **Do not use `http.ClientFetch` for this
  purpose**: its pinned implementation reads the entire response in
  `open`, and `read_body` only slices memory. A caller-provided arbitrary
  client layer can have different policies; this adapter does not
  override that layer's behavior.

The common admission checks retain the existing HTTP method, URL,
positive timeout and transport-owned framing/header restrictions.
Plain HTTP is still allowed only for literal 127.0.0.1; real HTTPS
requires an independently supplied audited TLS and host policy.
There is no adapter-layer retry, redirect following, auto decompression
or provider/status interpretation. In the pinned upstream Reactor a
stale pooled socket may be retried internally on open; applications
requiring exactly one physical attempt should compose the bare Reactor
with `max_idle_per_host=0` (no pooling, no stale pooled-socket retry).
Do not compose upstream Redirects/Retry middleware.

The incremental adapter opens once, delivers the response head including
repeated headers, then reads at most the pinned
`http.CLIENT_READ_CHUNK_BYTES` (16 KiB) until EOF. It never calls the
next read before the synchronous sink accepts the previous chunk; the
reactor itself may maintain bounded receive buffers. The explicit
positive total body cap is independent of the buffered cap; one-byte
over-limit probe distinguishes exact EOF from excess, never emits an
over-limit chunk, and does not accumulate response bytes. A false
sink callback requests cancellation. The linear BodyHandle is consumed
on every typed success/error/cancellation path, even after a partial
response; primary errors win over secondary close errors, and successful
pumping reports a close failure. No raw provider URL, body, header or
transport exception appears in portable error text.

Pinned upstream Blood v0.0.30 (commit
`c28f09053cb2fdabfd3bd6ee6aa8222ad3614309`), actual lock entry HTTP
`blake3:5b107830bbc0b97d96ddcebf7ebe692a9e31ed70d28d3b88a320bdb50f7ab366`:
[`client/service.blood`](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/http/client/service.blood)
declares the linear open/read/close seam;
[`client/live.blood`](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/http/client/live.blood)
distinguishes buffered ClientFetch and incremental Live;
[`h1/egress_reactor.blood`](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/http/h1/egress_reactor.blood)
documents Reactor lifecycle and stale pooled-socket retry.

The native-only example
`examples/req-http-stream` composes a literal-localhost Reactor,
TLS disabled for this fixture only, no pooling or middleware, and a
stdout sink. Run the independently built fixture with
`python3 scripts/check-http-stream.py target/req-http-stream`. The
server gates EOF on observing an actual first sink chunk, checks peer
socket closure on cancellation and timeout, asserts one request per
case and the executable checks zero open body handles before leaving
the composed Reactor. These are synthetic local fixtures, not live
provider requests or a production TLS recommendation.
