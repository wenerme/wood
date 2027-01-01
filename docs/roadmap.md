# Potential directions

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

Next: [woctl portable CLI and Service milestones](woctl.md). Initial native and freestanding buffered application runs real shared command code, portable schema-based runtime and local/remote offline contracts. Complete native/browser transport integration, actual browser async streaming, server-only dynamic operation discovery and persistent browser profiles before expanding command families.

Current woctl vertical slices: explicit native loopback HTTP profile and compile-once dynamic discovery/call fixture, browser metadata-only profile persistence and bounded guest-owned binary cat stream. Next audited native TLS, general asynchronous browser fetch/service execution, meaningful CLI commands and richer stream protocols.
