# Scoped named-pluck compatibility

This fixed Peggy 5.1.1 corpus covers uniquely owned syntactically
action-free named picks that refer to an independently scoped action
rule. Cases cover single/multiple/anonymous picks, group and repeated
captures, ordered-choice rollback, and multiple start rules. Existing
grammar checking owns label validity; no emitter change is intended.

Generate parser into the example package using the updated Woody:

    woody peg generate --capture --bindings tools/peg-named-pluck/bindings.json --namespace-name wood.examples.peg_named_pluck_generated --start-rule start --start-rule single --start-rule multiple --start-rule repeated --start-rule choice tools/peg-named-pluck/capture.peggy > examples/peg-named-pluck-generated/generated.blood

Generate or verify the independent expectation fixture:

    node tools/peg-named-pluck/oracle.cjs /path/to/peggy --check

The reference matrix has 460 cases (36 accepted, 424 rejected).
Native and freestanding WASM verification must use generated source
and the Blood compiler before claiming parity.
