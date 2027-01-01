# Static delimited repetition oracle

This independent fixture exercises the generated standalone recognizer and
native capture for Peggy 5.1.1 static delimited repetitions. Original
recognizer, capture and class fixtures are intentionally unchanged.

The first item is parsed without a delimiter. Later delimiter/item pairs
commit only when both succeed; a failed element restores the position
before its delimiter. No trailing separator is consumed by repetition.
The result is a List of item values only, unless the surrounding text
operator captures the entire source span (including separators). The
upper bound is checked before trying any new pair. Repetition is greedy
and does not backtrack successful pairs to satisfy later expressions.
If fewer than the minimum items match, the whole repeat fails.
Finite nullable repetitions are allowed; unbounded repetitions require
progress of the body or separator. The first item may be empty when
the separator guarantees subsequent progress. Dynamic/function bounds
and host semantic code are rejected; no host execution. Existing static
bound ceiling 1024 and reversed-bound rejection remain intentional
generator admission limitations.

Peggy source reference: release 5.1.1 commit
b4014fd62ce8ba46866bb19a648b09fceb91f8cd,
lib/compiler/passes/generate-bytecode.js: buildRangeBody, repeated.
The oracle compiles only its tracked action-free AST with static bounds
and compares independent native capture values and recognition outcomes.
Nested labels and pluck inside separators produce no output; separate
label scopes follow the checker. Shared step/depth/input bounds remain
in force, including tentative pair work and failed probes.

Run `tools/peg-delimited/verify.sh /path/to/scratch` with pinned Blood and
Wasmtime. Optional development-only reference verification:
`PEGGY_MODULE=/path/to/peggy node tools/peg-delimited/oracle.cjs`.
The fixture is grouped into 32-case functions to keep native/WASM
compilation tractable; no runtime Peggy dependency.
