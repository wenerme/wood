# ADR 0008: Standalone operations and conservative conversion

Status: accepted; representative code and offline tests implemented.

A native wire document is independently usable. Endpoint metadata and concrete
operation bindings supply portable declarations and typed codecs. Request
resolution and execution belong to wood.req. Native protocol schemas never
depend on execution, credentials, normalized IR or provider clients.

Provider convenience wrappers are optional. OpenAI uses standalone Chat and
Responses operations; no mandatory client.openai package. WeCom demonstrates
a stateful layer (explicit token clock/cache and business-level error
handling). It reuses the underlying declarations and codecs. No live
credentials are needed in the fixture suite. The transport contract explicitly
supports an injected streaming sink and cancellation; native network
implementation and backpressure across asynchronous host boundaries remain
separate future work.

A normalized capability type is distinct from native wire representations.
Preserve original native values and represent absence explicitly. OpenAI
Chat/Responses text-only emission and Anthropic-to-OpenAI text emission
require a caller-selected loss policy; foreign provider model selection is
explicit. Unsupported nested content, provider-bound state and opaque
semantics must not be silently dropped, even under AllowLoss. Keep generic
SSE framing separate from Chat choice aggregation and Responses lifecycle
collection. Do not invent a complete response from a partial stream.

See docs/req.md, docs/openai-operations.md, docs/wecom.md,
docs/genmsg-chat-stream.md and docs/genmsg-outbound.md for contracts and limits.
