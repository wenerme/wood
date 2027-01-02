# Localhost Anthropic typed SSE fixture

An independent native executable composes the actual optional
`wood.req.http` stream transport over the pinned bare `http.Client.Reactor`
(no pooling/middleware; literal loopback HTTP fixture only), a replaceable
sink, `wood.api.anthropic.operations.MessageStreamReader` and optional
native `MessageCollector`.

The synthetic POST uses the existing typed Messages operation and
custom tool schema. The server fixtures carry no authentication or
external requests; the collected tool call is data and is **never
executed**. The reader consumes one typed frame at a time and returns
the exact acknowledged prefix before processing any remaining bytes.
The capture takes ownership of the current reader from its state,
processes the chunk, and restores it even on a refused callback.
Transport owns and closes its own body handle.

Build the native example and run the independent Python fixture:

```sh
blood --frozen build wood.examples.anthropic_http_stream.main -o target/anthropic-http-stream
python3 scripts/check-anthropic-http-stream.py target/anthropic-http-stream
```

The server checks the real POST method, URL, version header, entire
typed request body and absence of credentials, then gates terminal
events and HTTP EOF on receiving a marker emitted only after a typed
`InputJson` delta has been accepted by the collector. It sends UTF-8
in separate HTTP chunks. The test validates the final typed tool call,
exact large integer, Unicode and token usage, plus acknowledged
consumed byte counts. It independently tests:

- Explicit sink cancellation, preserving a cancelled reader and
  collector and closing the peer socket.
- Native in-stream failure, preserving a typed fault and refusing a
  following malformed suffix. Consumed bytes end exactly at the
  admitted frame; any remaining bytes that reached the sink are
  counted as unconsumed.
- HTTP EOF with a truncated SSE frame or missing native terminal event:
  no projected final message.
- Truncated HTTP body, separate from SSE framing failure.
- Non-success HTTP status and invalid response media type before body
  consumption.

Each request verifies one native dial, one server request, zero open
body handles after return and no retry. The observed receive
fragmentation is transport-dependent; acknowledged frame boundaries
and semantic collection are not. The default native Reactor obeys its
explicit host policy; this fixture uses no real provider, no tool
execution, and no TLS bypass outside literal localhost.
