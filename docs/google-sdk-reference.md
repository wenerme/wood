# Executable Google SDK reference (C3/P1)

Optional pinned dev-time references: official @google/genai 3.12.0,
@ai-sdk/google 4.0.150 with ai 7.1.23. No production dependency.
The single shared fixture fixtures/reference/google/generate-tool-stream.json
has two independently asserted native requests, native SSE payloads and
separate expected normalized semantics. Exact method/route, essential
headers and JSON-equivalent body are captured through injected Fetch;
global Fetch throws, all credentials are inert fixture strings, automatic
tool execution is disabled and no tool executor registered. Stream frames
are emitted one byte at a time. The second official SDK call uses an
explicit fixture tool result with prior user/model history.

Native STOP remains STOP, the normalized adapter reports tool-calls and
synthesizes a tool call ID because the native call has no ID. SDK adds an
empty generationConfig; adapter also adds AUTO toolConfig. The official
SDK attaches sdkHttpResponse outside the native wire. These differences
are not normalized back into native DTOs. Exact JSON member order is
not an SDK compatibility guarantee.

Run:
- pnpm exec vitest run --config vitest.config.ts tests/reference/google-generate-workflow.test.ts
- pnpm exec tsc --noEmit -p tsconfig.reference.json
- node tests/reference/google-replay.ts (regenerate fixture literals)
- blood test wood.api.google.operations --engine native --offline

Blood uses the same fixture literals to bind both typed requests and pull
the exact native SSE byte payloads with existing GenerateStreamReader;
asserts native finish, argument object, absent call ID, text and usage.
No actual provider requests or tool calls. Interactions SDK surface exists
in @google/genai 3.12.0, but this first slice covers GenerateContent only.

## Interactions explicit tool-result stream reference

The pinned official GenAI SDK additionally exercises two synthetic native
Interactions POST streams against the same unversioned fixture origin,
`/v1beta/interactions`, with JSON content type and SSE Accept. First the
stream delivers a typed function-call step and a terminal transport marker
after `interaction.completed` reports **requires_action**. The caller then
provides a fixed `function_result` step (linked by `call_id` and
`previous_interaction_id`), not a tool execution, and observes a second
stream ending in completed status. UTF-8 SSE fragments arrive one byte at
a time. Both exact request bodies and ordered decoded SDK events match
independent fixtures. The native pull reader stops at the CR ending the
sentinel blank line, leaving the trailing LF in the caller-owned suffix. Native replay consumes the same framing, asserts
typed call linkage, constructs the second request using native DTOs and
observes independent usage snapshots 5 and 9 (not added).
The SDK-only `automatic_continuation:false` is intentionally not present
in either HTTP body. Provider automatic decode continuation
(`requires_continuation`, opaque continuation token) is distinct from
manual tool-result submission and not implemented here. No retries,
live provider traffic, credential access, or tool execution.

- `pnpm exec vitest run --config vitest.config.ts tests/reference/google-interactions-stream.test.ts`
- `node tests/reference/google-interactions-stream-replay.ts` (regenerate native replay)
- `blood test wood.api.google.operations --engine native --offline`
