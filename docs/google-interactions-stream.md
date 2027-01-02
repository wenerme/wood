# Interactions SSE framing and native event decoding

Pure byte reader; no actual provider requests, transport connections, automatic
resume/retries or event-triggered tools. Reuse generic wood.sse framing and
native Interaction Event schema. Raw frame name, data and event ID remain
available; native JSON event_type controls typed decoding. The pinned SDK
wraps parsed SSE data as its internal InteractionSSEStreamEvent.data; this
wrapper is not an additional object required on the wire.

Pinned Python GenAI 3.12.0
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos):
- types/interactions/interactionsseevent.py 3a6fc57edd018b0c62c1c9409270d6572d40ad5c.
- types/interactions/interactionssestreamevent.py 700d806e0e7412af42a85156cafb9ff1cf8c887b.
- utils/eventstreaming.py 6fc316c1148f2703ac8d5fef1b3b230cfd8e53ce
  (_parse_event: joins data lines, exact sentinel comparison, ignores data-less frames).
- interactions.py 2239457a11c3ea4a22ad423d83a6855abb04270f
  (create/get SSE status 200 and sentinel "[DONE]").

Exactly one decoded frame per pull; caller retains suffix, including after
the terminal marker. The marker is exact data "[DONE]", not event: done, not a
JSON event and not semantic completion. A completion event may carry a failed
or incomplete provider status. Only marker termination is accepted by this
strict reader (missing marker and truncated frame are separate errors), even
though pinned SDK iterator may end on EOF. A resumed suffix can contain only
the terminal marker. Error event is delivered once and reader stops. Future
JSON event variants retain raw wire, while malformed known envelopes fail
strictly. Header admission and positive byte/frame bounds are explicit.
No lifecycle state reconstruction or final response collection is claimed.
