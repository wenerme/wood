# Development toolchain upgrade (2027-01-02)

Owner requested Node 26 LTS, Bun 1.5, latest pnpm and recursive
development dependency update. Official Node 26.15.1 Lithium release
(2026-12-17); actual Linux binary downloaded from nodejs.org and matched
published SHA256. Actual Node 26.15.1, Bun 1.5.0, pnpm 12.31.0.
Registry latest for all 10 direct dev dependencies was independently
queried; all resolved versions match the registry latest tag at this check.

Ran `pnpm up -r --latest --save-exact --ignore-scripts --include-workspace-root`
(the only JS workspace is root), then `pnpm install --frozen-lockfile --ignore-scripts`
using the same pinned store and versions. Lockfile supply-chain policy
passed. Changes: @types/node 24.13.5→26.6.12, Playwright 1.64.1→1.66.1,
TypeScript 7.0.2→7.1.2. Other seven direct packages were already latest.
Do not approve lifecycle scripts just because pnpm reports pending builds;
current scoped tests work without them. One transitive package,
node-domexception 1.0.0, is deprecated. Blood workspace/toolchain unchanged.

TypeScript reference check passed. Actual Node 26.15.1 Vitest provider
suite 9/9; actual Bun 1.5.0 same suite 9/9 (Anthropic Messages, OpenAI
Responses, Google GenerateContent/Interactions). C3 stale Google renderer
diagnostic identified locally and verified matching failed Linux job
165016642159, run 53285133458. The renderer now emits the compiler-required
`.clone()` present in the native test, preserving generated output.
MacOS job for ca9b428 passed; Linux failed only in the pinned independent
reference gate from this drift. New full hosted CI still required. Historical
Node24/Bun1.4 benchmark receipts keep their actual versions.
