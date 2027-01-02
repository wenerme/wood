# Reference-driven, Blood-native development

Study mature implementations deeply, then implement the behavior using
idiomatic Blood. Preserve independent, executable evidence.

For substantial modules choose references by role: specification,
implementation, tests, fixtures, benchmarks, architecture, and real
usage. Record immutable revisions, license, applicable contracts and
limitations. No one implementation defines every dimension. For example,
provider specs own native wire schemas; official SDKs expose serialization
behavior; AI SDK is a reference for normalized capability and stream behavior;
Wode supplies application and query semantics.

Prefer reference tests before implementation, neutral checked-in expected
fixtures before self-produced outputs, and focused differential comparisons.
Investigate failures rather than silently regenerate golden results.
Distinguish implementation defect, missing/unsupported capability, upstream
change or defect, intentional difference, representation difference, invalid
reference assumption and environment dependence. Document accepted deviations
with regression tests.

## Development and distribution boundary

Blood is the production implementation and official compiler. Woody provides
reusable developer feedback; woctl remains product-focused. Formal development
tools may include **Bun**, **pnpm 12**, **Vitest**, **Playwright** and Node where
the actual tool requires it. Pin versions and one authoritative JS lockfile;
verify runtime compatibility instead of assuming Bun and Node are interchangeable.
No JS/host scripting runtime is required by native library consumers or
generated artifacts merely to perform native functionality. Bootstrap and
native Blood unit tests remain independently usable where practical.

Use native Blood reusable libraries and Woody where mature, Bun/TypeScript
for reference fixtures, validation and new developer scripts, and retain
working Python/shell tools until replacing them adds concrete value. Avoid
parallel implementations of the same tool. No real model credentials/network
required by offline mock SDK tests. Grammar inspection never executes embedded
code. Trusted action-free reference generation is a distinct test step.

## Reference and conformance

Use explicit prerequisite checks. Distinguish discovered, applicable, executed,
passed, failed, skipped, expected failures, unsupported, unexpected passes,
timeouts, and deviations. Do not call a skipped test passed. Pin baseline
and discover upstream changes separately; do not silently update references.
Use deterministic seeds/shrinking for property-based tests and keep minimized
regressions. Benchmark identical semantics on the same input; compare cold
generation/compile, warm runtime separately, record host/runtime versions.

Four verification levels: focused local checks; workspace/native/CI;
independent reference/differential; extended browser, WASM, large conformance,
performance and soak. Select the relevant level, cache where safe, build
native artifacts once per test session. Test actual CLI, stderr/exit codes,
and generated source instead of only unit-level code.

## Dogfooding and roadmap

Expose completed reusable functionality promptly via Woody, not separate
temporary apps per task. Keep general tools independent of repo-specific scripts.
Explore explicit workspace-aware temporary scripts with pinned Blood,
isolated manifests and explicit deps/caps, no repository mutation or implicit
dependency acquisition. Future plugin/runtime/DSL studies remain exploratory.
See [external references](../.agents/docs/references.md). The immediate
reference workspace and tests progress independently from Schema First,
Grammar First, Service First, native and browser WASM, and woctl.

## Reproducible development reference workspace

Pinned Node 26.15.1 (Lithium LTS), Bun 1.5.0, pnpm 12.31.0, Vitest 5.1.2,
TypeScript 7.1.2, Peggy 5.1.1 and Playwright 1.66.1.
Use the single root pnpm lock; keep all JS node_modules at the root,
not inside Blood package source trees. Install Node, Bun and pnpm
at these versions before the development-only recipes:

    just dev-bootstrap
    just reference-fetch
    just reference-test

Fetching source fixtures is explicit and verifies pinned Git blob identities.
Reference execution is offline; missing inputs cause failure with a remedy.
Linux CI runs both Node and Bun reference tests and the Chromium test suite.
Native Blood build/test/bootstrap do not require these tools. The independent
AI SDK stream fixture details are in [OpenAI reference tests](reference-openai-ai-sdk.md).
