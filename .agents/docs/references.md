# Curated external engineering references

Pins below were inspected from public source; these projects were not built,
executed, or benchmarked against Wood 0.0.30. Their documented results are not
Wood results. All four have MIT root licenses; preserve appropriate notices
if importing code or substantial fixtures. Prefer applicable patterns over
copying implementation details.

## Blood Browser

[context-dot-dev/blood-browser d582a0ce](https://github.com/context-dot-dev/blood-browser/tree/d582a0ce6b3d222551d4af52b6a00c74a2044114),
Blood 0.0.21, MIT Context.dev/contributors. Inspected ARCHITECTURE and
CONFORMANCE docs, pkg/engine/js/ast.blood, pkg/dom/dom.blood,
pkg/layout/batch.blood and damage.blood, pkg/net/protocol.blood,
net/netio manifests, tests/test262/parse.md, tests/net and layout READMEs,
bench/history/record.mjs. Flat arena and indexed side tables reduce allocations;
explicit depth limits and separate shape/version/damage facts permit safe fast
paths. Wood action: typed ExprIds, source spans, bounded traversal, measure
memory before compaction. Keep req/service contracts pure with explicit request
lifecycles, host-only I/O, resources, final/error/cancel. Compare parse-only
and execution cases distinctly, report raw measured denominators and timeouts.
The conformance report refers to older measured commit 29e1a69, not head.

## Switchblade

[anomalyco/switchblade db914413](https://github.com/anomalyco/switchblade/tree/db9144133d734839f97df7d83c0eef422cee1876),
Blood 0.0.28 compiler c3b7430, MIT Anomaly. Inspected docs/ARCHITECTURE.md,
PLUGINS.md, libs/plugin, plugin-host, bwasm/VENDORED.md, src/host/app_services,
tools/build_plugin.blood, feedback.blood, scripts/test.sh, toolchain.sh and
blood-feedback.sh. Pure contract/host/interpreter separation, explicit effects,
terminal lifecycle and fuel/memory/depth limits, independent versioned ABI.
Vendored bwasm 0.4.0 at 9a42bffa, separate MIT Kit Langton. Research-only
future plugin reuse; no new ABI or interpreter now. Thin wrappers, pinned
compiler/std checksums, deterministic build staging and local diagnostic
feedback inform Woody scripts. No automatic upstream feedback submission.

## BloodScript

[rbaljinder/bloodscript a85488a1](https://github.com/rbaljinder/BloodScript/tree/a85488a1051960008a8473eb04d87acd52114a0e),
ordinary build documented Blood 0.0.23, MIT Baljinder Randhawa. Inspected
DESIGN.md, engine/dsl.blood, engine/package.blood, compiler/languages.blood.
Pure typed DSL output and source-located problems, explicit registration at
composition root; source mapping preserves lines but not columns. Direct
compiler integration is optional patched fork. Wood: support precise source
diagnostics and deterministic generation without a compiler fork or new DSL
framework until a real use case.

## Blood in the Browser

[blood-school/blood-in-the-browser 4a16330a](https://github.com/blood-school/blood-in-the-browser/tree/4a16330a64ecbee7066636240f2aa50d7aac0ebc),
patched Blood 0.0.25, clang/wasm-ld19, MIT Blood School/Ivars Gmizo with
NOTICES for compiler/std assets. Inspected README, build.sh, web/worker.js,
web/blood.js: bounded output, single request worker, explicit failure and
worker replacement. Their tests compare checker fixtures to native; no
general program execution, native effects or Wood package parity. Assets
require external build/download. Future browser compiler research only.

## Existing references

- anomalyco/blood pinned 0.0.30 for actual APIs and compiler diagnostics.
- Peggy 5.1.1 b4014fd; actual grammar, parser, tests and deterministic
  source/span oracle, see docs/grammar-first.md.
- wenerme/wode 52f5cf4: grammar corpus, MiniQuery Document Query/evaluation,
  schema and service design. Existing Go req/WeCom implementations remain
  request/client behavioral references.
- Provider official protocol specifications and SDK inventory pins in
  fixtures/schema-inventory, AI SDK normalized behavior as a separate
  development reference, never authoritative for native wire completeness.
