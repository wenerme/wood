# Action-free Peggy recognition prototype

`wood.peg.generate_recognizer(grammar, namespace_name)` returns deterministic
Blood source, or a typed `GenerateError` with a UTF-8 byte span. The generated
package exposes `recognize(Vec<u16>) -> bool`: it accepts input exactly when
the first grammar rule consumes every UTF-16 code unit. It does not depend on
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
1,024 expression nodes, 4,096 aggregate literal UTF-16 units and 4,096 sequence/choice branches; input recursion uses native call stack, and there is
no packrat memoization, step/time limit, cancellation or adversarial-input
resource guarantee. Use only appropriate trusted input until resource
limits and diagnostics are implemented.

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
recognition cases cover 418 inputs (24 accepted/394 rejected) against
Peggy 5.1.1. This fixture does not establish full grammar or output
compatibility.
