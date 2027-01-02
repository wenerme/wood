# Ordered multi-source PEG bundles

Peggy 5.1.1's `generate([{source,text}, ...])` parses each source
independently and combines the rule ASTs in input order. Actual Wode
PostgreSQL and SQLite Makefiles compile several source files together,
not one merged grammar string. The ordered portable bundle API implements
that structural model, without loading files, executing code or exposing
a synthetic grammar that silently loses host initializer semantics.

- `parse_bundle(Vec<BundleInput>)` parses each explicit named source
  independently. It remaps child-before-parent arena IDs and all
  nested source spans into a single ordered rule graph. A synthetic
  LF separates source texts solely for coordinate slicing; source files
  are never concatenated and reparsed. A truncated file is still a
  syntax error in that file.
- `GrammarBundle.check()` reuses the existing structural checker for
  duplicate/undefined rules, cross-source left recursion, labels/pluck
  and bounded/unbounded repetition. It is not complete Peggy semantic
  or code-generation admission.
- `GrammarBundle.locate(span)` maps combined UTF-8 byte locations back
  to original source identity and span, including related diagnostics.
  Aggregate cross-file spans return None, never a guessed file.
  `source()` and `source_text()` retain original text and local
  top-level/per-parse initializer locations. A file name must be unique.
- `GrammarBundle.generate_recognizer` and `generate_parser` reuse the
  existing action-free native generators and their original size and
  resource limits. First source's first rule remains the default unless
  explicit starts are supplied.
- Grammar import declarations are explicitly unsupported for bundles;
  the separate local import-link plan remains available. Peggy's
  combine implementation retains first-AST imports rather than
  concatenating them, so this increment does not silently copy that
  behavior. Host initializers are retained for structural checking,
  but generation explicitly refuses them, actions and predicates.
  No code or import is evaluated.

Total source text including separating LF is bounded to 1 MiB; 1–32
sources, 65,536 combined expression nodes, 4,096 rules. Generator
prototype limits remain stricter (1,024 nodes, 128 rules). This is not a
claim of complete SQL parser code generation.

## Independent pinned static reference

Wode revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`,
Peggy 5.1.1 pinned grammar/AST/check-pass implementation from release
`b4014fd62ce8ba46866bb19a648b09fceb91f8cd`. The exact PostgreSQL
Makefile blob is `ad37aa06e229f766c6ae0e698f7f5b283484005a` and
SQLite Makefile blob `61c35aeb67e6663f8e013c101ee4441cbd6043c3`.
The independent pure grammar-description parser plus structural check
passes (no host code, no generated Wode parser) passed all four actual
Makefile profiles:

| Profile | Sources | Rules | Expression nodes |
|---|---:|---:|---:|
| PostgreSQL full | 6 | 408 | 5542 |
| PostgreSQL query | 4 | 161 | 1931 |
| SQLite full | 6 | 310 | 3290 |
| SQLite query | 4 | 144 | 1655 |

The profiles contain opaque initializers and therefore are intended as
**structural checker** acceptance cases, not action-free generator
fixtures. Cross-source duplicate/undefined diagnostic locations,
left recursion and nonconsuming repetition were independently verified
with synthetic controls. The
[actual reference output](receipts/peggy-bundle.json) contains both
independent official AST/check results and the Wood probe results. All
four profiles agreed exactly on rule/node/source counts and zero
structural errors. Source-local duplicate/undefined spans matched the
independent oracle, including related source identity; the cross-source
recursion and nullable repetition diagnostic kinds also matched.

## Verification workflow

Use the standalone development probe in `examples/peg-bundle-probe`
to keep file I/O and JSON fixture glue outside the portable library.
Its bounded stdin accepts a JSON object with explicit source strings;
it never executes embedded code. A future Woody command may consume
the same library API without changing the parser or generator.

    blood --frozen test wood.peg --engine native
    blood --frozen build wood.examples.peg_bundle_probe.main --release -o /tmp/peg-bundle-probe
    node scripts/check-peg-bundle-reference.mjs /tmp/peg-bundle-probe /path/to/wode /path/to/peggy

The reference script verifies exact upstream blobs, source order,
rule/node counts and no structural errors for the four real profiles.
It checks source-aware duplicate/undefined diagnostics and cross-source
recursion/repetition controls.

The action-free fixture compiler uses a trusted, handwritten three-file
grammar with static delimited repetition and explicit Main/Body/Prefix
start rules. Only this authored action-free grammar is passed to
Peggy.generate to produce independent capture expectations.

    node scripts/prepare-peg-bundle-fixture.mjs /tmp/peg-bundle-probe /path/to/peggy /tmp/peg-bundle-generated
    cd /tmp/peg-bundle-generated
    blood --frozen test wood.examples.peg_bundle_generated --engine native
    blood --frozen build wood.examples.peg_bundle_generated.wood_peg_bundle_smoke --emit cdylib --target wasm32-unknown-unknown -o /tmp/bundle.wasm
    wasmtime run --invoke wood_peg_bundle_smoke /tmp/bundle.wasm

The generated package is tracked in
`examples/peg-bundle-generated/` and is standalone with no PEG library
dependency. The source generator and all four generated fixture files
regenerated byte-identically with the final Wood probe and pinned Peggy.

## Verified result

At Wood baseline `43deea8`, Blood 0.0.30 check/lint passed with zero
findings and 87/87 native PEG tests passed. The native development
probe built and all four real Wode profile inspections passed, as did
every independent cross-file diagnostic control. The generated
action-free fixture checks 29 independent Peggy cases, 12 accepted
and 17 rejected, including multiple start rules and resource limits.
The independent package's check/lint/native test 1/1 passed. Its
freestanding WASM artifact had zero imports and returned 1 in
Wasmtime 52.0.1.

The [raw action-free fixture](receipts/fixture.json) is reproducible
source generation metadata, while the [verification receipt](receipts/verified.json)
records actual native/WASM execution and all source hashes. No Wode
host code was executed and no arbitrary grammar code is executed in
either script.
