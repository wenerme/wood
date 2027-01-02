# Generate-message foundation

Open Responses is a reference for Wood's portable capability vocabulary, not a requirement to mirror its entire wire schema. We follow its item-oriented context, typed tool calls and results, semantic event lifecycle and terminal response concepts ([specification, 2026-04-24](https://www.openresponses.org/specification/2026-04-24), [reference](https://www.openresponses.org/reference)). This is not a claim of Open Responses wire compliance. The native OpenAI, Anthropic, Google and other protocols retain their own semantics.

## Dependency direction

- `wood.api.wire`: capability-free protocol shape helpers using wood.json for strict JSON, FieldPatch and exact integer views; retains original JSON keys, ordering, numeric lexemes and extensions. No knowledge of providers.
- `wood.sse`: pure bounded incremental byte framing; CR/LF/CRLF, UTF-8 even across byte chunks, comments, multiline data, event, ID and retry metadata. Dispatch only on blank line; no reconnect or HTTP; [WHATWG SSE](https://html.spec.whatwg.org/multipage/server-sent-events.html#parsing-an-event-stream). The caller owns byte and frame budgets and must discard a decoder after failure.
- `wood.api.genmsg`: normalized Request, Response, ordered Input/Item, Message/Part, ToolDefinition/ToolCall/ToolResult, Usage, semantic Event, and typed GenerateMessage service contract. Source provenance contains the exact native DOM; open/opaque items and reasoning are not dropped. It does not require wood.api.openai or SSE.
- `wood.api.genmsg.adapter.openai`: native Chat/Responses request and response projections, Responses semantic event projection, SSE to event adapter. Explicit protocol selection and fixture tests. Native→IR projections plus conservative text-only outbound request emission. Chat streaming uses a choice-aware collector, separate from the Responses lifecycle. Chat choices stay separate output groups, whereas Responses has one ordered item trajectory; never invent a response status from Chat finish reasons. Native call ID and Responses item ID stay different.
- `wood.api.genmsg.collect`: pure collection of semantic event sequences. Checks increasing sequence where supplied, item identity and lifecycle, fragment append/done conflicts, terminal existence and no events after terminal; returns terminal response as authoritative and observed fragments separately. Unknown events remain in the original event list. It does not fabricate a terminal from fragments or verify every field in a terminal snapshot against deltas. SSE [DONE] is a transport sentinel, not a completion. Incomplete/failed terminals remain distinct.
- The Anthropic and Google adapters project representative native requests, responses and opaque content. Response IDs retain FieldPatch presence; Gemini model identity may be supplied by the caller, rather than invented from a response.
- See [Chat streaming](genmsg-chat-stream.md) and [outbound conversion](genmsg-outbound.md) for detailed supported paths and exclusions. Later: full item/content-part lifecycle, more outbound adapters, live transports and routing; tool execution and agents are separate effects, not schema packages.

All these packages have caps: []. Dependencies point from adapters to native and normalized schemas, never the reverse. Functions are named by actual scope. Tools are descriptions and calls only, never executed. Arguments remain strings until an explicitly validating executor accepts a completed call.

## Fidelity and limitations

A normalized projection is intentionally representative. Optional fields carry FieldPatch semantics; opaque data stays native in Source and raw per-item/usage data. The projection includes a note that unmapped properties remain only in the source; callers must not treat it as an exhaustive lossless normalized model. Source.native_json permits only the original protocol, rejects a different target, and does not re-encode edited normalized fields. The text-only outbound emitter reports per-path unsupported semantics and requires a caller-selected loss policy. No request state, reasoning, built-in tool or provider extension is silently translated today.

Responses event projection recognizes item add/done, text/argument deltas and done, terminal/error; other events are retained as opaque. SSE event names, when explicitly set, must match JSON type; OpenAI-compatible data-only frames are accepted. Chat chunk aggregation and conservative text-only outbound emission are implemented. No live provider, automatic retries, tool approval or durable session is implemented; the separate optional native HTTP adapter has a real loopback service fixture and has not been used to contact a provider. The native wire corpus remains unchanged; the independent tests and WASI example exercise the adapter and SSE/collector pipeline. The root justfile is the common developer and CI entry point.

For Google GenerateContent usage, derive aggregate input/output counts
only when the exact native total corroborates prompt/tool-input and
candidate/thought counts. Cached content is a subset, not added again.
Missing/null, inconsistent or overflowed evidence does not cause guessed
output. The pinned independent SDK mock includes the 12 input / 7 output /
19 total classification. Missing native tool-call IDs remain explicit
indexed diagnostics; no synthetic IDs are created.

## Bounded incremental Chat SSE reading

`wood.sse.Decoder.push_one` accepts arbitrary byte fragmentation and returns
consumed bytes plus at most one complete frame; it does not parse the suffix
before the application decides to resume. The original `push` batch API is
unchanged. `wood.api.genmsg.adapter.openai.ChatStreamReader` first validates
HTTP status and a single `text/event-stream` content type, then yields one
native typed Chat frame, opaque event, in-stream error or `[DONE]`. Line and
event limits bound decoder-owned data; the caller owns the supplied chunk and
any outputs it retains. Failure, cancellation and frames after the terminal
marker never become successful completion. EOF requires at least one chunk
and `[DONE]`; full choice/tool consistency remains the separate collector's
responsibility. An offline `wood.req.StreamSink` fixture proves that
cancelling at the first frame does not parse a malformed suffix or request
more data. The actual network transport owns socket cleanup; this does not
claim a general service streaming wire protocol, native HTTP streaming, or
streaming model inference. Wode's current remote service call is one JSON
response; don't invent service SSE semantics independently of that contract.
