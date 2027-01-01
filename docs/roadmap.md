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

Prioritize established external protocol contracts: Anthropic Messages, Gemini GenerateContent, Embeddings, then Rerank; subsequently explicit loss-aware IR adapters, provider clients and routing. See [protocols](protocols.md). Introduce a package once an established contract or concrete use case, dependency boundary and testable API exist. Maintain native and portable separation. Prioritize a working developer loop before framework development.
