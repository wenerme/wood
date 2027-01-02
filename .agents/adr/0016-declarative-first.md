# ADR 0016 — Declarative First and provider-aware request composition

Status: accepted; initial ordinary declaration and provider client slices implemented incrementally.

Wood favors readable declarations, sensible defaults and explicit composition.
Separate declaration, resolution, validation, auth/signing, execution and
decoding where the distinction earns its cost, not as mandatory framework
interfaces. This complements Schema First and Capability Completion.

- Ordinary HTTP should not require operation IDs, path segment arrays, replay
  metadata, endpoint registries or multiple intermediate objects. Keep existing
  operation definitions useful for independently composable typed contracts,
  streaming and multiple consumers, but do not require one per simple endpoint.
- The intended API-client URL policy joins both `users` and `/users` under the
  entire configured API base path (for example `https://api.example.test/v1`);
  absolute URLs replace that base. This differs from RFC reference resolution.
  Define percent encoding, slash/query preservation, repeated query/header
  values, explicit removal and replacement. Keep raw request/response access.
- Generic resolution must not accidentally inherit credentials across origins.
  Provider-specific auth is injected only after final destination validation;
  do not follow redirects implicitly or automatically retry billable/non-idempotent
  operations. Credential state stays outside ordinary serializable declarations.
- Optional provider clients belong under `wood.api.<provider>.client` and the
  corresponding API directory, not a generic `wood.client` hierarchy. Schema
  dependencies do not point to clients. Migrate the existing WeCom client and
  its consumers deliberately. Use a provider-native request type when useful;
  shared token refresh, business errors, auth, or signing justify the client.
  Typed methods and direct unwrapped endpoint calls should share the same
  machinery and security boundaries.
- Prior art: actual go-req Request.With/WithHook/Reconcile/Fetch/Do, go-wecom
  token and request handling, and Wode client/schema contracts guide behavior.
  Validate alternatives against pinned Blood tooling, not mechanical porting.

Acceptance: independently compiled consumer examples for uncomplicated GET,
JSON POST, defaults/relative/absolute URL and query/header edits; replaceable
buffered/stream transports and typed decoding. WeCom direct and typed methods
share token handling; OpenAI, Anthropic, and Google prove realistic offline
contracts. Demonstrate consumer before/after, unknown/error behavior, native
and WASM where portable, and no credentials crossing an unrelated origin.
No universal runtime registry, reflection framework or BaseClient is needed.

Other domains (query, verification, configuration, service and tool contracts)
use appropriate declarative types, not a universal declaration framework.
