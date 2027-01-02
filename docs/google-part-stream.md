# Ordered native Gemini stream part observations

This is a separate portable, bounded observer over typed GenerateContent
Response chunks, not a transport, agent runtime, or model-response
reconstruction. The earlier text-only collector remains a concise strict
projection; callers needing tools, media or unknown parts use PartCollector
and keep the original native events. PartCollector retains one flat ordered
list of original typed parts with observed choice index and role presence.
Interleaved choice order is therefore visible, and the observer does not
repeatedly clone an accumulated part vector while appending. The caller
separately verifies byte/SSE EOF with GenerateStreamReader.

The choice tracker distinguishes one unindexed trajectory from explicitly
indexed candidates, refuses duplicates, mixed index presence, updates after
a finish, missing finishes and blocked prompts. The latest supplied usage
snapshot (including null) is retained, never summed. Positive limits bound
chunks, choices, observed parts and canonical encoded part bytes; original
chunk budgets remain caller-owned. All provider-bound metadata, including
thought signatures and unknown parts, survive within original Part DTOs.
Other envelope metadata stays in the caller's authoritative original chunks.
The final result is an observation, not a replacement native wire document.

Part.function_observation classifies a native FunctionCall as complete
structured observation or unresolved (partialArgs, willContinue,
missing/invalid arguments). Complete does not mean authorized to execute.
No generated call ID; explicit, missing and null IDs are preserved. No
assembly of partial arguments, no server-tool invocation, no automatic
continuation, no use of opaque media or reasoning data.

Independent fixture runs actual pinned official @google/genai 3.12.0 and
Vercel @ai-sdk/google 4.0.150 / ai 7.1.23 against injected offline Fetch.
Three byte-fragmented frames carry ordinary multilingual text, two function
calls (one explicit ID, one absent), STOP and final cumulative usage 5/3/8.
Vercel reports normalized tool-calls and generates an ID for the absent
native ID; Wood does not. Official SDK fixture explicitly sends fixed
caller-provided results in a second request, yielding a synthetic "Done."
response. The native replay builds the same second body from typed
observations and fixed result data, preserving provider IDs and source
parts, without executing either function. Partial arguments and unsupported
future semantics remain native observations for caller handling.

- pnpm exec vitest run --config vitest.config.ts tests/reference/google-parallel-call-stream.test.ts
- node tests/reference/google-parallel-call-replay.ts
- blood test wood.api.google wood.api.google.operations --engine native --offline

No real provider traffic, credentials, function execution, media access or
automatic tool continuation is performed.
