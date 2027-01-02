# Bounded Gemini GenerateContent text stream collection

The native SSE reader is a byte/frame adapter. Its successful finish only
asserts complete transport framing, not model completion. The new pure
TextCollector consumes native typed Response chunks independently of SSE
and transport, and produces text observations rather than synthesizing
a native response. Consumers who require all provider data keep reading
the original chunks; tool, thought, media, signatures and future part
payloads are explicitly refused by the text-only collector.

Collection contract:
- Preserve arrival-order choice identity. Multiple choices need explicit
  indices; one wholly unindexed trajectory is allowed, with no fabricated
  index. Duplicate within a chunk or mixing indexed/unindexed is refused.
- Concatenate ordered text parts as provided. Any nonempty, non-unspecified
  native finish reason is observed verbatim, not interpreted as success.
  No candidate updates after its finish; usage-only tail is permitted.
- Require a finish for each observed choice. Empty choice sets, provider
  prompt blocking and partial semantic results cannot become completed
  observations. Caller separately verifies SSE/transport completion.
- Last supplied usage snapshot (including explicit null) wins; no
  arithmetic over partial/cumulative usage. The broader GenMsg adapter
  remains responsible for normalized accounting.
- Caller chooses positive chunk, choice and text-byte limits. Caller
  also owns native chunk bounds and retention. After push failure or
  finish, this observer is closed; no network or retry policy.

Independent fixture is exercised with pinned official @google/genai 3.12.0
and Vercel @ai-sdk/google 4.0.150, ai 7.1.23. The official SDK emits three
ordered native responses with UTF-8 split on every input byte, no DONE
sentinel, and a final usage-only event. Vercel emits the completed text,
stop reason and final 3/2/5 usage rather than summing prior observations.
The official SDK can also return a single partial chunk at complete
transport EOF; the text collector explicitly refuses a semantic finish
for that same fixture. All data are synthetic, local mock observations.

This is a text observation component, not a complete multimodal or
tool-call collector and not a replacement for raw native events.
No actual model calls, tools, credentials or network requests.

- pnpm exec vitest run --config vitest.config.ts tests/reference/google-multichunk.test.ts
- node tests/reference/google-multichunk-replay.ts
- blood test wood.api.google wood.api.google.operations --engine native --offline
