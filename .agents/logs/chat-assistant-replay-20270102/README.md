# Chat assistant response explicit replay projection

Pinned official OpenAI Python SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- src/openai/types/chat/chat_completion_message.py blob a3064da854e1cddc0ddc25e16fc2a2d0ae7d1dcc
- src/openai/types/chat/chat_completion_assistant_message_param.py blob 0bf29fd77a157bce77f9a59f12fdd38bf3b7fb45
- src/openai/types/chat/chat_completion_audio.py blob f15fdbc7589a8503dac169d3ace48dec94c8941a

Current manual assistant_calls convenience alone cannot preserve supplied
nullable content/refusal/legacy/audio input metadata. Direct projection
returns existing AssistantInputMessage via AssistantReplayProjection.
Strict lossless convenience fails if any output-only field omission
would occur. Caller may explicitly inspect projection diagnostics; no
automatic replay, state mutation, content synthesis, retrieval, tool
dispatch, provider access, audio encoding/decoding, or expiry inference.
Returned response remains unchanged. Supported known content/nullable
refusal, legacy calls, complete native function/custom/future tool calls
preserved. Response-only annotations, audio payload/expires_at/transcript
(ID alone maps to PriorAudio), audio extensions, unknown response
extensions and explicit null tool_calls reported by typed field-category
diagnostics, no sensitive values logged and no silent forwarding of
unverified output metadata. This is a directed shape projection, not
byte-identical generic response replay. Existing canonical codecs remain.
Independent exact fixture binds fixed static assistant history and explicit
user-supplied tool result to a typed declarative mock operation and final
usage. No provider or real tool calls. Audio field strings are inert
synthetic supplied data and never decoded. Unknown values are not
interpreted or executed. Coverage only previously unassessed final Chat
response DTO fields proven by new direct construction/read tests;
existing assistant parameter coverage unchanged.

## Actual scoped verification

Exact main6f11a669d2499cfb228b128532c820e6b066709e tree
bbdf0af84430cb4e005e3023e447ee4a732250fd isolated, Blood0.0.30 frozen5
max1. Scoped OpenAI, operations and importing example check PASS, lint0,
Native219/219 uncached. One fixture-only compiler correction: clone
call ID before moving assistant record while borrowed call list remains
visible. Production projection unchanged.
Actual freestanding Wasmtime export=1 imports0 raw393979 gzip135243
SHA256 6f905ac5f3975e41e53a45604baa35fa7aae7657f528c02b4d29d152791ed7ac.
Source checksums unchanged through Native/WASM. Actual merged coverage
checker PASS823 canonical Chat target IDs,7 sites/13 formerly unassessed
dimensions; merged-coverage.json materializes base6f plus verified additions
for root if base matches (otherwise merge proposal into latest).
