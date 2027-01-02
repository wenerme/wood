# Interactions REST operation declarations

Pinned Python GenAI 3.12.0 revision
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos):
- interactions.py blob 2239457a11c3ea4a22ad423d83a6855abb04270f
  (sync and async endpoint methods, route templates, content negotiation).
- models/createinteraction.py 16bac64b695784acdf889321904a2cbbaf304000.
- models/getinteractionbyid.py d372a6bae97b8e75f6f81358e8bb2c152c28149b.
- models/deleteinteraction.py 44e59ff0899b435b22981925251fecba7b05085e.
- models/cancelinteractionbyid.py f37ebc95d5a30ce06c1daea6c3fb71b9fd567eec.

Four transport-independent declarations reuse wood.req.Operation. CreateBody
is the native model/agent untagged union and requires exactly one branch ID,
including rejection of a contradictory extension field on typed encoding.
GET query binds include_input, last_event_id and stream; resume cursor
requires stream=true but is never followed automatically. Explicit false
differs from absent. Create stream mode derives from the native body, GET from
query, Accept follows the selected mode. API version is a path parameter,
host is caller-configured, and no credential is consumed. The SDK accepts
200 JSON/SSE for create/get, 200 any-media with no typed delete result, and
200 JSON for cancel. SSE termination marker [DONE] is recorded, not implemented
as stream execution. Creation is non-idempotent; other replay behavior stays
unknown, no SDK retry behavior copied. Delete and cancel are metadata only.

Only pure create/get request binding is implemented; no actual provider calls,
automatic replay/resume, stream execution, response decoding orchestration,
credential injection, or mutation is performed. Existing Interaction and
Event DTOs are independently usable. Future response adapters must preserve
native errors and SSE framing rather than infer completion from HTTP status.
