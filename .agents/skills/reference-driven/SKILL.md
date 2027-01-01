---
name: reference-driven
description: Use independent references, pinned oracles, differential tests and conformance evidence to build Wood functionality.
---
# Reference-driven development

Read [principles](../../../docs/reference-driven.md) and actual domain source.
- Select explicit reference roles and immutable revision/license. Inspect the
  actual compiler/std and real Blood projects before choosing an implementation.
- Create independent expected records, deterministic mock transports or source
  fixtures. No live inference, arbitrary host code execution or self-golden
  regeneration. Preserve exact wire/lexical information when JS loses it.
- Implement idiomatic Blood vertical slices and compare actual behavior;
  investigate meaningful differences. Document intentional deviations.
- For development only, use pinned Bun/pnpm/Vitest or verified Node and
  Playwright as appropriate. Production libraries/generated binaries and
  native bootstrap remain independent. Prefer direct process arrays, explicit
  environment, bounded stdin/stdout, timeout and build-once helpers.
- Track conformance denominators honestly and benchmarks with equal semantics,
  separate cold generation/build from warm runtime; keep seeds and fixtures.
- Expose ready capabilities through Woody and use them in repo work. Do not
  replace independent references with Wood's own output for the sake of self-hosting.
