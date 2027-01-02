# Google GenerateContent operations and incremental SSE

The capability-free `wood.api.google.operations` package binds the existing
native GenerateContent DTOs without a client wrapper or platform transport.
[Gemini REST](https://aistudio.google.com/api-reference/generate-content)
documents POST paths `/v1beta/models/{model}:generateContent` and
`/v1beta/models/{model}:streamGenerateContent`; pinned Python SDK
bbd1aae3 models.py 4533/4629 and async 6819/6915 use the same custom
verbs with streaming `alt=sse`. The binder reuses wood.req's terminal
CustomVerb segment and the existing Google provider error envelope.

- `prepare_generate(client, options, model_resource, request, stream)`
  binds a full `models/{id}` resource to the path. The request body is
  the existing typed Request.to_value(), with no inserted model property
  or SDK config transformation. The operation owns POST and the body,
  forces `alt=sse` for streaming, and removes inherited alt values for
  ordinary JSON. Caller endpoint, other query/headers, authentication,
  timeout and metadata options remain explicit. Replay is conservatively
  NonIdempotent.
- The default prefix is the Developer API versioned URL. Existing
  Request.validate_mode(Mldev/Vertex) is available explicitly and
  documents converter-only restrictions; this native binder does not
  impose SDK coercions or claim live model admission. Vertex resource
  paths and full Vertex response semantics are not implemented here.
- `decode_generate(raw)` uses the same typed Outcome as embedding
  operations. Original HTTP metadata and raw bytes survive success,
  HTTP error and invalid body. HTTP status wins over native shape;
  success can represent partial or blocked native responses.

## Incremental native stream consumption

Transport remains independent: a caller supplies its own
`wood.req.StreamTransport` and `StreamSink`. After a successful HTTP
head with a unique text/event-stream Content-Type, use
`GenerateStreamReader.new(head, limits)` with explicit positive line,
event, total consumed byte and frame-count limits. Each push_one returns
the consumed byte count and at most one native frame; the caller retains
and submits any remaining bytes, unless cancelling intentionally.
There is no whole-stream accumulation.

`GenerateFrame.Chunk` carries the existing native GenerateContent.Response
alongside a raw SSE Frame (the exact joined data text, event name, ID and
explicit-event marker, not original transport line endings). Structured
Google error envelopes in ordinary data or named error events are returned
once as Error and further consumption/finish is refused. Unknown explicitly
named events remain opaque. There is no normalized GenMsg projection,
candidate merging, tool execution, text concatenation, usage summation or
inferred finish reason.

Native SSE EOF differs from OpenAI's sentinel. Pinned SDK
models.py 4679–4719 yields converted structured response chunks; its
_api_client.py request_streamed (2412) consumes segments and detects
native errors. The strict reader uses completed SSE events only and does
not implement the SDK's raw JSON line fallback or tail flush
(_api_client.py 627–676). A raw non-SSE body is not a native data frame;
unrecognized SSE fields are ignored per ordinary framing. An unterminated
line or undispatched event at EOF is refused. The reader accepts a clean
HTTP EOF with at least one valid native chunk, without requiring [DONE]
or claiming provider-level candidate completion. The finish summary
reports consumed bytes and delivered frames/responses only. A caller
must process all suffix bytes before reporting transport EOF.

Cancellation only closes the portable reader. Returning false from the
transport sink asks the transport to stop and clean up resources.
The independent importing probe drives real portable native and
freestanding logic with an offline mock transport; it observes a first
typed response before emitting usage or EOF. Tests include byte-split
UTF-8, CRLF and multiline data, unknown named event, error/cancel,
malformed suffix, missing Content-Type, strict EOF and bounded input.
No provider call, TLS, credential use, model execution or real socket
behavior is tested.
