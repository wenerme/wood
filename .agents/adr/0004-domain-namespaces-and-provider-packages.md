# ADR 0004: Domain paths and provider-specific API packages
Status: Superseded in public namespace naming by ADR 0006, 2027-01-01. Refines package naming in ADRs 0001–0003.

The owner prefers durable domain paths without the repository-name prefix. Use `pkg/core` and `pkg/api`, not `pkg/wood_core` or `pkg/wood_api`. Blood 0.0.30 supports nested workspace members and dotted package names: `pkg/api/openai` is `api.openai`. All member manifests remain explicit, including capabilities and dependency grants.

The shared API package owns portable identifiers, registry types and service contracts; it does not depend on specific provider packages. OpenAI, Anthropic, Google and Jina own their native protocol definitions. OpenRouter owns compatible provider bindings and documented divergences, rather than duplicating OpenAI schemas. The catalog is a separate composition package that imports concrete definitions and provider identities. Keep protocols, provider identity, service contracts, model capabilities, adapters and clients distinct. Implement actual definitions before introducing a directory; metadata-only packages are explicitly labeled as such, not claimed as implemented wire schemas.

This is an early source-level namespace rename, intentionally without aliases for the original unreleased package names. Wire identifiers, fixture contents, CLI behavior, external freestanding WASM export and compiler pin stay unchanged. Verify with the frozen workspace graph, Native and WASM CI, and the same fixture oracle.
