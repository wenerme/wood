# SDK and native Interactions stream continuation

Base main39a87, pinned @google/genai3.12.0, Node26.15.1/Bun1.5.0 and
Blood0.0.30. Actual isolated scoped check/lint0, Native operations
24/24, package.lock byte-identical. Node/Bun reference 2/2 each,
strict TS check. Two explicit POST mock Fetch streams, each byte
fragmented to force UTF-8/CRLF boundaries, requires_action then
explicit deterministic function_result by call_id and
previous_interaction_id with no executor or real provider. Separate
usage observed in both turns. SDK-only automatic continuation setting
does not enter the request body. Native collector dispatches DONE at
CR and preserves one unconsumed LF for caller-owned buffer. Generated
fixture and authoritative renderer updated together after compiler
ownership and stream-boundary feedback. No new runtime dependency.
