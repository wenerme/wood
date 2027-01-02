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
