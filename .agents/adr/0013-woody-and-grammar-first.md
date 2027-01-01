# ADR 0013: Woody and Grammar First

Status: accepted. Refines ADR 0001's initial application naming.

Wood retains its repository and library namespace. The developer application is
Woody, apps/woody, wood.app.woody, executable woody. woctl stays the product CLI;
blood remains the language toolchain; just and scripts bootstrap without a
Woody dependency. Use native std.cli derivation and reusable CLI facilities.
Keep developer-only functionality out of woctl.

Grammar First uses the actual Peggy 5.1.1 language description and Wode
behavior as references, not interchangeable PEG syntax. Keep host action source
and positions, never execute embedded host code during inspection/formatting,
and explicitly diagnose unsupported recognition-affecting semantics. Portable
grammar/language/query libraries precede complete UI and self-hosting; do not
invent speculative framework layers. Use source-level and actual differential
fixtures, native and freestanding WASM execution, and measured scale evidence.

See docs/woody.md and docs/grammar-first.md for independent incremental work.
