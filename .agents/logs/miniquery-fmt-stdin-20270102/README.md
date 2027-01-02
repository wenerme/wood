# Woody MiniQuery format stdin

Scope exact39a87; independently compiled Woody check/lint0 and Native46/46,
real release compiled and pinned Wode oracle passed. Input selection:
exactly one positional query or explicit --stdin; bounded strict UTF-8,
legacy default preserved and generated frontend explicit, no fallback.
New 15 exact stdin cases, including four raw NUL strings and 11 argv
parities, seven input/syntax controls (including oversize and invalid
UTF-8) and three legacy controls. Prior 283-case C1 reference preserved:
240 exact typed AST,41 reject,2 raw UTF-16 exclusions,239 exact
format+1 refusal,180 scalar/180 predicate exact. Frozen lock unchanged.

Reference harness handled observed Node spawnSync EPIPE only in explicitly
expected early refusal stages: actual exit2/no stdout/no signal and
matching full JSON diagnostics must still be present. Normal inputs and
unknown transport errors fail. Final observed six early closures; no
ordinary failure ignored. This fixes harness transport, not language
recognition or limits. See independent receipt.
