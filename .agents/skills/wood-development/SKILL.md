---
name: wood-development
description: Develop and verify the Wood Blood workspace, packages, tests, native CLI and WASM examples.
---

# Wood development

1. Read AGENTS.md, relevant package.blood and adjacent tests. Review docs/architecture.md for dependency and capability boundaries. Use the pinned upstream references in .agents/docs/blood-upstream.md.
2. Check the actual compiler: scripts/wood doctor, blood guide, blood map, blood show --sig, blood pkg search. Verify APIs against the pin; do not assume other languages' imports or effects syntax.
3. Implement the smallest meaningful change in the owning package. Keep native I/O in composition roots. Declare caps and test_caps, dependency caps, and FFI only when needed. Use typed failures, explicit service/layer composition and resource ownership.
4. Add sibling *_tests.blood covering relevant positive, negative and boundary cases. Replace services with test layers. Check, lint and test incrementally, then run scripts/wood ci. Verify native and WASM distinct entry points and preserve package.lock.
5. Document actual commands, results and unverified targets; record important decisions as ADRs and measured results in .agents/logs. Do not claim a build or hosted CI run that was not observed.

For externally specified protocols, build small reusable foundations early. Read docs/protocols.md, preserve native wire semantics, add synthetic fixtures and explicit compatibility decisions, run scripts/wood contracts, and verify WASI. Keep wire schemas independent of clients and routing.
