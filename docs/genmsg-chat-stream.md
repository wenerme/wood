# OpenAI Chat streaming collection

The capability adapter `wood.api.genmsg.adapter.openai.chat_sse` accepts a framed SSE event (from `wood.sse`). It separates native Chat chunk documents, the `[DONE]` sentinel, JSON error objects, and opaque named events. The pure `collect_chat` consumes a caller-owned bounded list of these frames. It returns `ChatCollected`, not a fabricated native Chat completion or a Responses document.

- Choices and tool calls are independently tracked by their wire indexes and emitted in ascending index order. Interleaved choices do not merge.
- Adjacent text and refusal fragments are concatenated in event order; opaque content arrays are retained. Tool argument fragments are concatenated as strings, not validated as JSON or executed.
- Missing/null/explicit empty content remains distinguishable; usage takes the most recent non-null snapshot, never sums cumulative totals. Zero token counts remain explicit.
- Conflicting stream identity/metadata, repeated indexes in a single chunk, choice data after finish, missing finish, missing sentinel, and in-stream errors fail collection. Unknown event names and unknown or incomplete tool types remain opaque. A role is required; no synthetic roles, IDs or arguments are introduced.
- The ordered `frames` contain every semantic native chunk and opaque named event. Output group and tool raw values are fragment arrays; a merged text/refusal part's raw value is its first delta. Message raw contains all its deltas. No exact-byte or generated native response round-trip is claimed.

Limitations: this is a strict finite offline collection profile, not a streaming transport or an incremental state object; callers bound memory and handle cancellation and nonterminal errors. Known chunk JSON is parsed once to detect error objects and revalidated by the native decoder. Frame provenance is semantic JSON, not original SSE headers/whitespace. Identity is required to stay fixed. Reasoning, legacy function calls, logprobs, audio, annotations, provider custom tool semantics, and arbitrary content ordering within a single object are retained in source rather than fully normalized. The list collector does not yet claim optimal asymptotic performance. The protocol WASI example executes a representative Chat stream with Wasmtime 52.0.1; freestanding browser execution of this collector has not been established. Cross-protocol outbound projection is a separate milestone.

Design references (independently implemented):

- Wode `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, [Chat codec createStreamDecoder](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/api/generate-message/adapter/openai-chat-completions/codec.ts): per-choice/tool state, accumulated arguments, stop semantics, final usage. Wood deliberately does not synthesize fallback IDs or default arguments.
- type-o `a183c25d0ce76ac4562d199b47b70fe36552dc20`, [ai/completions_stream.blood](https://github.com/oorestisime/type-o/blob/a183c25d0ce76ac4562d199b47b70fe36552dc20/ai/completions_stream.blood): independently indexed tool state and end usage; Wood also preserves multiple choices.
- bloody-agents `1910b5482e3dd30b8789035c29c4709c5792c1c9`, [agent loop](https://github.com/hlix-ai/bloody-agents/blob/1910b5482e3dd30b8789035c29c4709c5792c1c9/packages/agents/agent.blood): separates tool execution from wire parsing.
- [Open Responses specification](https://www.openresponses.org/specification), [OpenAI Chat API](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create.md). Responses has a terminal response event; Chat does not. This collector therefore validates per-choice finish and a Chat SSE sentinel rather than treating a Chat stream as Responses.

An opt-in `ChatCollected.choice_logprobs(index)` projection collects typed
native content/refusal token observations independently by choice index.
It appends lists in source order, retains exact numeric lexemes, bytes and
per-token extensions, and distinguishes absent, null and empty lists.
It does not merge conflicting per-frame envelope extensions or synthesize a
final native response; those remain in each original choice fragment.
Malformed known token fields fail only this typed projection.
