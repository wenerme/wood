# Explicit Blood-native semantic hooks

The native semantic vertical slice is deliberately separate from the
action-free generator. Existing `generate_recognizer*` and
`generate_parser*` still reject every host action/predicate and emit
exactly their original types and snapshots.

`semantic_sites(grammar)` enumerates opaque action and positive/negative
predicate sites (byte spans and kinds). A consumer supplies a
`HookBinding{kind,code_span,expected_body,function_name}` for every
site and calls `generate_bound_parser(grammar, namespace, starts, bindings)`.
The kind and byte span must match exactly, the expected body must match
the original UTF-8 bytes, and each site must be bound exactly once.
Missing, duplicate, unused, stale, mismatched or malformed bindings fail
generation. Function names are restricted to a bounded `hook_` plus
ASCII lowercase/digit/underscore identifier. No opaque source text is
included in emitted Blood.

The emitted module expects separately compiled trusted functions in its
namespace. Contracts (normal Blood type/effect checking) are:

    fn hook_action(input:Vec<u16>, start:u64, end:u64, move value:Capture)->Option<Capture>
    fn hook_predicate(input:Vec<u16>, position:u64)->bool

The action sees the child capture value and consumed half-open UTF-16
input range. The bound-only Capture adds Integer{i64} to
Text/List/Null/Undefined. A positive predicate succeeds when its
function returns true; negative succeeds when false. Both consume no
input and successful captures yield Undefined. A hook action returning
None is a typed SemanticHookFailed fault, not ordinary parse rejection;
the fault propagates through recognition, ordered choice, lookahead,
text capture and omitted values. The convenience bool recognize still
cannot report typed faults, as in the action-free API; use recognize_with
or parse_capture_with for diagnostics. Hook functions participate in
compiler ownership and effect constraints; example package caps:[].
Hooks are trusted application code, not sandboxed. The generated budget
bounds generated operations and captures, not arbitrary hook computation,
allocation or returned value size. The owner must review their complexity,
purity and effects separately.

Peggy's native JS actions receive lexical label values and can read
initializer state, execute arbitrary effects, return arbitrary JS values
or throw, and semantic predicates can inspect preceding labels. The
current bound subset deliberately rejects all labels/pluck, initializers,
imports and dynamic/host-code repetition bounds, rather than pretending
to preserve lexical environments. It does not evaluate JS or translate
opaque code, and does not claim general semantic parity. The included
reference fixture uses only reviewed total integer calculations and
input-position predicates; the separate host failure test intentionally
does not correspond to the reference's total action.

## Verification

The fixture grammar is explicitly SHA-256 pinned by the optional
reference oracle before it invokes Peggy 5.1.1. It never executes
external or arbitrary grammar input. The reference script verifies the
action-free structural subset plus the exact approved semantic body
source; the compiled native fixture never includes or executes those
JS bodies. It verifies nested numeric captures, sum actions, reserved
keyword negative predicate, positive x/EOF predicates, ordinary rejection,
and large finite sums. It also independently asserts host failure
propagation through ordered choice and text capture.

Peggy source reference: b4014fd62ce8ba46866bb19a648b09fceb91f8cd,
lib/compiler/passes/generate-bytecode.js (action, buildSemanticPredicate,
buildRangeCall); actual upstream label-scope and bound behavior are not
simulated by this first subset.

Run `tools/peg-semantic/verify.sh /path/to/scratch` with Blood 0.0.30
and Wasmtime. Optional independent reference check:
`PEGGY_MODULE=/path/to/peggy node tools/peg-semantic/oracle.cjs`.

## Versioned binding manifest

`decode_hook_manifest(text)` decodes strict version 1 JSON to HookBinding
values, using native std.json Doc Unicode validation and Value's
duplicate-preserving exact number representation. It requires the exact
schema in `bindings.json` (unknown/duplicate/missing fields, nulls, wrong
types, non-integer or coerced byte offsets, invalid hook names and duplicate
bindings rejected; 1 MiB input and 1024 entries ceilings). This is a data
format, not executable code or authorization. Even a decoded manifest
must pass generate_bound_parser's exact grammar kind/body/span matching.
A CLI can read this manifest and grammar independently, then invoke
generate_bound_parser. This package does not itself read files or
execute external code.
