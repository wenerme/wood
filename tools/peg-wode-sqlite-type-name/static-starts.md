# Opt-in static capture entry specialization

## Measured motivating case (not a universal compiler claim)

Pinned Blood 0.0.30 release, freestanding SQLite NamePath export before
TypeName consolidation: 70,613 bytes, WebAssembly code section 69,675 bytes,
122 functions. Same export after adding TypeName to the canonical Identifier
program: 96,496 bytes, code section 95,529 bytes, 138 functions. Difference
25,883 bytes overall, 25,854 in executable code. Both zero imports, Wasmtime
and Node return1. No custom `name` sections in either artifact, so individual
function identities are not directly proven by binary metadata. Identifier's
default-entry export remained roughly 43.8KB while TypeName export102,429B.

The source has a precise plausible linkage cause: `parse_name_path_units`
called `parse_name_capture(input,rule:str)`, which converts the name to
UTF-16 and passes a dynamic `Some(name)` to `parse_capture_with`; the latter
branches to every allowed `peg_crN`, including newly admitted TypeName.
The default `None` Identifier caller does not need that dynamic branch.

## Scope and safety

`woody peg generate --capture --private --static-starts --bindings ...`
opts into static capture entry helpers only for V2 scoped manifests.
Existing generation without the flag must remain byte-identical, including
V1/V2/V3/V4 public and private snapshots. V1/V3/V4 static mode explicitly
refused, rather than unverified semantics. No change to generated recognition,
validation, resource/semantic hooks, grammar syntax, capture construction,
legacy dynamic dispatcher, selected starts or caps. The added private
`peg_parse_entry_0`, `_1`, etc. correspond to the validated allowed-start
order, not the physical rule ordinal; implicit start generates entry0 only.
Each direct entry uses identical ceiling checks, input limit order, starting
budget/depth and complete-input capture finish before direct `peg_crN` call.
Dynamic invalid-start-name checks are not relevant to a compile-time selected
entry; no new way to invoke disallowed starts. Numeric suffixes avoid
identifier mangling/collision with Unicode grammar names. These are private
implementation entrypoints, not additional public application API.

The TypeName generator script explicitly orders Identifier0, Object1,
Qualified2, Column3, TypeWord4, TypeName5, enables static entries and keeps
the legacy generated dynamic API. Typed object/path/type facades use direct
entry calls; original Identifier remains on its unchanged default call.
The direct outputs must match dynamic captures and explicit errors under
normal and restricted budgets; test compares 6 starts ×8 raw UTF16 inputs ×10
limits =480 result/capture pairs. Includes syntax refusal, semantic numeric
error, malformed UTF16 raw units, InvalidLimits, InputLimit, StepLimit and
DepthLimit. Prior independent oracle fixtures and native tests unchanged.

## Required verification (source-only until compiler release)

1. Build actual pinned Woody with only generator/CLI patch, verify no-flag
   output against every existing snapshot (including six-start TypeName
   baseline), and new opt-in output starts with exact baseline bytes. Test
   invalid flag combinations and duplicate allowed starts. Regenerate
   SQLite artifact twice with actual tool; do not fabricate generated file.
2. Apply typed direct-entry calls and runtime parity tests in isolated B
   checkout. Baseline A is identical main revision with original dynamic
   facade and original generated source; both build under identical pinned
   release flags and fresh/isolated caches. No timing claim or concurrency
   sensitivity, just measured bytes/function/code section count.
3. Run scoped check/lint/Native generator+Woody and full SQLite lexical tests,
   old and new pinned Peggy fixture checks (number/signed, identifier/path,
   type, remaining unaffected), and old/new independent importers. If static
   or dynamic behavior differs, do not claim improvement or integrate.
4. Build real A/B freestanding `wood.examples.sqlite_name_path.wood_sqlite_name_path_smoke`,
   Identifier default, TypeName, optional other preserved consumers. Verify
   zero imports and actual Wasmtime/Node invoke1 for every module. Record SHA,
   byte size, code section length and function count via exact WASM header
   and LEB section parsing. Report source size increase and actual module
   changes, including any negative tradeoff, without assuming dead-code
   elimination guarantees beyond measured builds.

This is a focused static entry generation feature; no new compiler optimization,
parser runtime engine, or universal DCE claim.

## Actual verification and A/B receipt

Exact Wood `af966b9960e29c159e22351536501db13988666e`, tree
`630240a0878d908db829351653ea7da533044c96` plus this isolated overlay,
pinned Blood 0.0.30: PEG and Woody check/lint zero findings, Native PEG
104/104 and Woody30/30; actual new Woody built. Actual no-flag regeneration
matched all 43 recorded entries (40 unique generated sources) plus standalone
ordered bundle snapshot, 44/44 checks in the archived base. Additionally the new V4 PG operator
snapshot at `f045a4b` (generator/CLI unchanged from this base) regenerated
exact 53,247 bytes SHA-256 `061c09a61dfb5097580d4b2fd18a3711715f79a2cb641c2f5ff3d2f9474035d3`,
45/45 checks total. V1/V2/V3/V4 existing paths
and action-free snapshots unchanged. Opt-in snapshot generated twice
byte-identical, exact old 192,464-byte prefix, new 195,640 bytes SHA-256
`116f5bf974475cc1b0e8e5c8dd8520ecc2f97b339f9b5552346781a7ff2cec9c`.

SQLite lexical Native21/21, including all 480 direct-vs-dynamic exact
capture/error result comparisons, all prior fixture tests, and five
independent consumers1/1 each (all check/lint zero). Independent Identifier,
name path, TypeName, unsigned and signed numeric Peggy oracle checks remain
exact. Compiler required explicit Vec annotation in a source test and mapping
the static entry error alone in direct `catch` (not transferring borrowed
Result values): both fixed without introducing a capture clone.
`blood pkg lock` verified five dependencies, lock unchanged.

A and B built the same five release exports on the exact same archived
workspace, using the same pinned compiler and flags
`--release --emit cdylib --target wasm32-unknown-unknown`. A rebuilt all
five modules byte-identically to the preceding TypeName verification.
Actual Wasmtime and Node executed each A and B module with value1, zero
imports. Only binary size measured, no elapsed performance benchmark:

| Consumer | Dynamic bytes | Static bytes | Delta | Functions A→B | Code bytes A→B |
|---|---:|---:|---:|---:|---:|
| NamePath | 96,496 | 70,499 | -25,997 (-26.94%) | 138→125 | 95,529→69,643 |
| TypeName | 102,429 | 87,462 | -14,967 (-14.61%) | 149→141 | 101,397→86,491 |
| Identifier | 43,808 | 43,808 | 0, byte-identical | 101→101 | 42,990→42,990 |
| Number | 34,717 | 34,717 | 0, byte-identical | 99→99 | 33,879→33,879 |
| SignedNumber | 47,401 | 47,401 | 0, byte-identical | 110→110 | 46,524→46,524 |

NamePath is now 114 bytes below the earlier isolated four-start baseline
70,613B while retaining TypeName in the same canonical source. The generated
Blood source grows3,176 bytes by adding six private entries. See the
[exact A/B receipt](static-starts-receipt.json) and
[prior no-flag regeneration receipt](static-starts-no-flag-regeneration.json)
(43 source entries, separate exact bundle and additional f045a4b PG operator). This establishes
selective linking for these actual consumers on the pinned compiler, not
universal dead-code elimination guarantees.
