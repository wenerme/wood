# Wood engineering instructions

- Read the existing package and its tests before adding a utility. Keep apps as composition roots; portable dependencies belong in cohesive pkg domains. Do not add empty packages or generic utility dumping grounds. Build cohesive reusable foundations early for established external contracts and reuse cases; see docs/protocols.md. Keep provider, protocol, model, capability, wire schema, IR, adapters, clients and routing distinct.
- Use the exact pinned Blood toolchain in workspace.blood. Discover with blood guide, blood map, blood show and blood pkg search; verify APIs using compiler diagnostics, not guessed syntax.
- Declare package capabilities and dependency grants explicitly. Use native services/layers, needs, provide, fails and ownership; avoid generic IoC runtime, broad Host/FFI grants and hidden side effects.
- Test incrementally (scripts/wood check, lint, test), then run scripts/wood ci for integration changes. For protocol changes, prove unknown-field and optional-field fidelity, fixture parity and explicit conversion limits. Preserve generated package.lock; no mandatory Node build pipeline.
- Keep README, docs and relevant tests synchronized. Record significant decisions in .agents/adr; keep measured results and known gaps in .agents/logs.
- Consult .agents/skills/wood-development/SKILL.md for deeper workflows and .agents/docs/blood-upstream.md for revision-pinned upstream knowledge.
