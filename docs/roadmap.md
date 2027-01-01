# Implementation roadmap

## High-priority parallel tracks

- **Schema First (S0–S4)**: pinned upstream inventory, typed DTO/extension codec architecture proven in Chat, Responses and Messages, comprehensive P0 fields/variants/events, broad P1/P2 providers, reproducible development-time maintenance and measured compilation/size. [Detailed milestones and coverage](schema-first.md). This is a distinct deliverable, not gated by client requests.
- **woctl/Service/WASM**: keep existing verified native/browser/loopback/TLS fixture work; progress actual production-oriented transport policies, useful commands and service contracts and incremental host effects without fabricating generic streaming support.

## Potential directions

These are areas to explore, not promised features or placeholder packages.

- Native desktop applications, Blood UI
- WebAssembly libraries and plugins
- Go and Bun interoperability, explicit FFI boundaries
- PostgreSQL and SQLite adapters
- AI SDK and model providers
- Agent runtime, sessions, MCP and ACP
- Durable workers and Chord integration
- NATS, RPC and event-driven infrastructure

Native OpenAI Chat/Responses, Anthropic Messages and Gemini GenerateContent foundations are implemented; Embeddings/Rerank also have representative native wire schemas. Prioritize broader fixture coverage, additional normalized emission (Gemini, tools and reasoning where semantics permit), native HTTP and asynchronous streaming transports, and routing. Dedicated provider wrappers are optional and require demonstrated value. See [protocols](protocols.md). Introduce a package once an established contract or concrete use case, dependency boundary and testable API exist. Maintain native and portable separation. Prioritize a working developer loop before framework development.

[woctl portable CLI and Service milestones](woctl.md) now have actual shared native/browser typed commands, pre-EOF binary streaming, context storage, configured service catalog and dynamic same-origin/loopback discovery and invocation.

Current woctl vertical slices: explicit native loopback HTTP profile and compile-once dynamic discovery/call fixture, browser metadata-only profile persistence and bounded guest-owned binary cat stream. Official AWS-LC TLS fixture now validates real service composition but is not production TLS admission. Next explicit production trust policy, meaningful CLI commands and concrete richer stream protocols.
