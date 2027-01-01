# ADR 0014: Reference-driven, Blood-native engineering

Accepted incremental decision (2027-01-02). Refines earlier optional JS
*development* stance, not native library/runtime boundaries.

Use mature sources, official specifications, independent executable tests
and pinned fixtures to define and compare behavior. Adopt useful upstream
knowledge without mechanically translating foreign runtimes or perpetuating
upstream defects. Record intentional differences and measured evidence.

Bun may be a formal development prerequisite; pnpm 12 is the authoritative
JS package manager. Vitest supports deterministic reference/differential tests,
Playwright browser/WASM verification, Node where actual compatibility requires.
Pin versions. Maintain one lock, keep reference development separate from
production Blood packages/compiled binaries and offline fixtures. Preserve
non-circular native bootstrap and ordinary Blood checks.

Prefer Blood/Woody for reusable proven functionality, Bun/TS for development
experiments and reference tests, retain existing Python/shell when effective.
Do not build a speculative general reference manager, DSL or plugin runtime.
Dogfood the tools, retain independent reference oracles. Document performance
and conformance evidence separately by applicable/executed/unsupported scope.
