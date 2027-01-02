# Gemini Interactions: native SSE lifecycle and usage

First schema slice of the Interactions API. This is deliberately separate
from GenerateContent, whose uppercase modalities and camelCase usage names
are not interchangeable with this protocol's snake_case data.

Authoritative wire examples: [Google's streaming Interactions guide](https://ai.google.dev/gemini-api/docs/streaming).
Pinned source: [Python GenAI 3.12.0 commit bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions).
Verified pinned files:

- `interactionsseevent.py` blob `3a6fc57edd018b0c62c1c9409270d6572d40ad5c` (seven event variants).
- `interactionsseeventinteraction.py` blob `d84c2a3587af756a585cf38c0ca82d383c97e969` (partial resource, ID and status required).
- `interactioncreatedevent.py`, `interactioncompletedevent.py`, `interactionstatusupdate.py`, `errorevent.py` (typed lifecycle/error event envelope).
- `usage.py` blob `5611d8d5e86d80194c04daa4c51293855e16943c` and nested `modalitytokens.py`, `groundingtoolcount.py`, `responsemodality.py`.
- `error.py` blob `c0c0f502827083e53bef84459a70c6ff97ca3f43`.
- `interaction.py` is the wider unary contract and not conflated with the partial streaming resource.

The slice implements all 15 documented usage fields, including four modality
breakdowns, grounding counts, and cumulative live durations; all ten known
statuses, five modality strings, three grounding categories, and unknown
values. Counts are independent provider observations, nonnegative u64 without
floating-point rounding. Integral alternate lexical forms are accepted and
canonicalized for known counts; unknown fields retain original numeric
lexemes. Missing/null/empty remain distinct.

The `Event` union owns the event discriminator. All seven pinned JSON SSE event envelopes are typed: created, completed,
status update, error, step.start, step.delta, step.stop.
A completed event is not automatically a successful interaction; its
status can require further action or continuation. JSON event_id and
continuation_token are distinct opaque strings. No automatic continuation
or resumption, inference, accounting, HTTP request, service, or network
behavior is implemented. Unknown future events remain explicitly opaque. Partial snapshots now share
the native Step union with step.start. Seventeen of 24 step variants (user_input, model_output, function_call, function_result, thought,
Google Search, URL context, File Search, Maps, MCP server tool and Tool Search call/result) and all five native common contents are typed; other step variants are
explicitly opaque. See the step schema note for exact nested coverage. The SSE done/[DONE] marker is framing, not a
JSON event. The pinned SSE union does not include websocket cancellation
events; those remain outside this slice. Future milestones: remaining native typed
step/delta contracts, actual SSE binding, full unary interaction/create DTOs,
tool calling, and request/continuation operations.

Inventory denominator: pinned `google/genai/_gaos/types/interactions/step.py`
(blob `55db818e61708c0375eff59b84ce9bd8a02d716a`) has 24 distinct
`_STEP_VARIANTS` discriminators, including the previously missed
`system_input`. The corresponding `stepdeltadata.py` blob
`c8107155ffbed996466ce86eb53b09477e82ecc3` has 29 delta discriminators.
No extra typed coverage is claimed by correcting the denominator.
