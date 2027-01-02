# Declarative First: first consumer slice

Base ca9b4286ecf767af1f60b6de404e4c773f6f6280, Blood 0.0.30.
Initial generic declaration, WeCom migration, OpenAI explicit endpoint,
Anthropic Count Tokens and Google versioned operations compile together.
Full native no-verdict-cache check passed, lint 0, 1531/1531 tests.
Compiler corrections: Vec ownership in example, variant parentheses,
explicit catch propagation, no API examples based on guessed syntax.

- `wood.req.Declaration.get("/models").resolve(client)` replaces ordinary
  boilerplate; old named operations still work. URL-embedded query semantics
  and strict bounded path policy are documented. Origin change drops all
  inherited headers, query and body, including unknown credential names;
  explicit per-call values remain caller-owned.
- WeCom now resides in `wood.api.wecom.client`; direct JSON calls and
  existing typed GetUser share the token cache and checked sender. Fixed
  origin, reserved query collisions and dangerous header/base overrides
  are rejected before token acquisition.
- Optional OpenAI Endpoint provides direct `request` and `stream_request`
  in addition to inspectable binding of typed operations. Mock credentials
  are injected in an execution copy only after the endpoint is validated.
- Anthropic Count Tokens typed direct operation uses the existing schema
  and native error representation. Google GenerateContent explicit API
  version binds like SDK Interactions; pinned official SDK fixture executes
  mock create/get, exact query/body, 2/2 Vitest and strict TS checks passed.
- Ordinary request, WeCom client, Anthropic Count Tokens, and OpenAI direct portable examples
  each built and ran in Wasmtime 52.0.1, returned 1. Real native woctl
  loopback transport regression passed. No real provider calls or credentials.
- Registry 152 build commands / 153 host assertions; historical 144/145
  trace unchanged. Compiler `blood fmt --help` explicitly reports formatting
  is not implemented at this pin; use readable handwritten conventions,
  `blood lint`, and targeted review, not mass cosmetic changes.

See docs/req.md, docs/wecom.md, docs/openai-provider-client.md and
docs/google-declarative-alignment.md for exact public APIs, reference
revisions and limitations. Do not infer general URL parsing, arbitrary
redirect safety, token concurrency, TLS trust or live provider support.
