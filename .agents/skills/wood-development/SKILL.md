---
name: wood-development
description: Develop and verify the Wood Blood workspace, packages, tests, native CLI and WASM examples.
---

# Wood development

1. Read AGENTS.md, relevant package.blood and adjacent tests. Review docs/architecture.md for dependency and capability boundaries. Use the pinned upstream references in .agents/docs/blood-upstream.md.
2. Check the actual compiler: just doctor, blood guide, blood map, blood show --sig, blood pkg search. Verify APIs against the pin; do not assume other languages' imports or effects syntax.
3. Implement the smallest meaningful change in the owning package. Keep native I/O in composition roots. Declare caps and test_caps, dependency caps, and FFI only when needed. Use typed failures, explicit service/layer composition and resource ownership.
4. Add sibling *_tests.blood covering relevant positive, negative and boundary cases. Replace services with test layers. Check, lint and test incrementally, then run just ci. Verify native and WASM distinct entry points and preserve package.lock.
5. Document actual commands, results and unverified targets; record important decisions as ADRs and measured results in .agents/logs. Do not claim a build or hosted CI run that was not observed.

For externally specified protocols, follow [schema-first development](../schema-first/SKILL.md) and build comprehensive reusable native DTO libraries independently of client demand. Read docs/protocols.md and docs/genmsg.md, preserve native wire semantics, add synthetic fixtures and explicit compatibility decisions, run just contracts, and verify WASI. Keep wire schemas independent of clients and routing.

For a substantial capability, use the [Capability Completion checklist](../../../.agents/adr/0015-capability-completion.md): exercise the independent consumer and actual developer/product entry point, compare reference behavior, test errors and limits, measure comparable performance where relevant, and update current usage docs. Migrate duplicate implementations only after parity and preserve existing verification targets when changing tooling.

For request infrastructure, follow [Declarative First](../../adr/0016-declarative-first.md): show independent consumer code, prefer sensible defaults and shared typed/direct execution, verify final destination before auth/signing, test origin changes and resource/error behavior. Keep provider-specific client namespaces adjacent to native schemas without creating a reverse dependency.

For WKT and credential work, follow [ADR 0017](../../adr/0017-well-known-types-and-credential-boundaries.md): reuse std clock/time types where appropriate, prove typed time-domain semantics and independent consumers, redact credential displays, resolve coherent values, validate before auth, compose native services with explicit ownership. Do not introduce a universal cache or provider registry.
