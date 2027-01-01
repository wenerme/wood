# Action-free Peggy recognition prototype

`wood.peg.generate_recognizer(grammar, namespace_name)` returns deterministic
Blood source, or a typed `GenerateError` with a UTF-8 byte span. The generated
package exposes `recognize_with(Vec<u16>, Option<Vec<u16>>, RecognitionLimits)
-> bool fails {RecognitionError}`: a true/false result means ordinary full
match/rejection, and resource or start-rule admission errors are distinct.
`recognize(Vec<u16>) -> bool` remains a convenience wrapper using the
default rule and default limits; it maps typed admission errors to false.
Use the fallible API for diagnostics. It does not depend on
`wood.peg`, a PEG VM, Node, Peggy, or IO capabilities. The generator uses the
existing native typed AST.

This is a recognition-only subset, not a complete parser generator: no
capture values, syntax trees, user semantic actions, semantic predicates,
initializer execution, or Peggy diagnostic parity. It supports case-sensitive
literal terminals (numeric UTF-16 units), any single code unit, ordered
choice, sequence, local rule references, groups, labels/text (recognition
only), syntactic positive/negative lookahead, optional, zero-or-more,
one-or-more and constant nondelimited repetitions (including finite nullable
repetition). Dynamic, delimited, Unicode/case-insensitive character class or
literal rules, external libraries/imports, and host code are rejected
explicitly. No embedded host code is executed.

Failure returns None from generated internal functions; sequence state is
local, ordered choice commits its first successful branch, and lookahead
restores the original offset. Repetition is greedy, never backtracks to
satisfy a later expression. Nullable unbounded repetition and zero-consumption
rule recursion are rejected at generation. The prototype is intentionally
conservative: static repetition bounds up to 1,024, maximum 128 local rules,
1,024 expression nodes, 4,096 aggregate literal UTF-16 units and 4,096 sequence/choice branches; input recursion uses native call stack, with explicit depth admission. It is not a general sandbox:
there is no packrat memoization, wall-clock cancellation, or host memory
quota; callers still own input allocation and host scheduling.

The generated limits are caller-provided but hard-capped at 1,000,000
steps, 256 active rule/expression frames and 1,048,576 input UTF-16 units
(defaults equal these ceilings; lower limits, including zero, are valid).
One step is charged for every rule/expression entrance, plus the full
literal's code-unit length before comparison. The budget is shared across
backtracking and lookahead; exhaustion is a typed StepLimit/DepthLimit
that propagates before optional/choice/negative lookahead can treat it as
an ordinary mismatch. InputLimit is checked before parsing, and an attempted
non-progressing unbounded repeat is a defensive NonProgress failure.
InvalidLimits rejects callers trying to exceed the ceilings.

For explicit allowed starts, use
`wood.peg.generate_recognizer_with(grammar, namespace_name, allowed_start_rules)`.
Name vectors carry UTF-16 units and are validated against the declared local
rules. The first listed start is the default; the empty list keeps the
first grammar rule (as does the original generator API). An explicit
runtime name not on the allowlist fails InvalidStartRule, distinct from
recognition rejection. The prototype requires concrete rule names (no
wildcard), rejects duplicates/unknown names, caps aggregate allowed name
units at 4,096, and does not expose non-start rule functions.

## Verification

The tracked fixture `action-free.peggy` is the only grammar executed by the
optional official Peggy oracle. The oracle checks the action-free AST
subset before generation, uses exactly Peggy 5.1.1, and emits independent
recognition expectations as Blood data. It does not execute Wode or arbitrary
imported grammars. It covers ordered-choice commitment and rollback, recursive
balanced groups, finite nullable repetition, greediness, bounded repeats,
lookahead, and surrogate pairs/lone units.

From the repository root, with pinned Blood/Clang/Wasmtime:
```sh
tools/peg-generator/verify.sh /path/to/scratch
```

Optional regenerate/check the oracle expectations using a development-only
Peggy installation:
```sh
npm install --prefix /path/to/scratch --ignore-scripts --save-exact peggy@5.1.1
PEGGY_MODULE=/path/to/scratch/node_modules/peggy node tools/peg-generator/oracle.cjs
# Explicit review update only:
PEGGY_MODULE=/path/to/scratch/node_modules/peggy node tools/peg-generator/oracle.cjs --write
```

Normal Blood development and the generated package do not require Node.
`verify.sh` compiles the generator, checks exact source regeneration,
compiles and runs the generated package natively and as freestanding WASM.
The checked-in generated package has `caps:[]`, `deps:[]`. Optional
recognition cases cover 434 input/start pairs (30 accepted/404 rejected) against
Peggy 5.1.1, including ordered default/explicit start selection. Additional
resource tests check invalid starts and limits, deep recursion rejection,
normal rejection versus exhaustion, and the exact 43/44-step threshold at
a final negative lookahead to ensure an error is never treated as absence.
This fixture does not establish full grammar or output
compatibility.
