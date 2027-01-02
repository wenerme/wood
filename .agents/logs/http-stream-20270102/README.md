# Optional actual native incremental HTTP

Base9670c86 + scoped source, pinned Blood HTTP package. Check/lint0,
Native10/10 (three existing buffered tests plus seven stream regression
tests). Actual build of native independent loopback fixture SHA256
7be1ec62a8a6df54d0c88cf98d113363b19523b23631a6bdfbb9953c10df31e8.
Seven real localhost cases: first chunked sink bytes observed before
server is permitted to send EOF, head/chunk cancel and timeout peer
closure, exact cap/overflow, truncated framing and 307 no-follow.
Exactly one physical dial and zero open handles for fixture. Upstream
bare Reactor configured no idle pool; ClientFetch is buffered, not a
streaming client. No implicit retry or provider requests, no credentials,
real public TLS policy remains application-owned. Read/pump cap/close error
priority and redaction tested. Runtime framing error mapped to fixed HTTP
response failed diagnostic by upstream. See package README.
