# Exact Wode MiniQuery Values closure (experimental)

This fixture adds original Values, List, AnyValue and FunctionCall to
the independently proven 14-rule Value closure. All 18 original rules
are copied from the pinned Wode Git blob without reduced dependencies;
only their independently verified top-level keyword initializer is
retained separately for the trusted Peggy 5.1.1 oracle. This is not
the full 53-rule grammar or public MiniQuery AST.

The exact Values inner tail action has lexical parameters (a,next),
including the unused inherited a. The middle action sees (a,b); the
outer action sees (next). The narrow new generator support is uniquely
owned ZeroOrMore on the already-supported inherited nested action path,
with an immutable prefix per iteration, owned local output, rollback
on mismatch, fault propagation and nonprogress checks. Other
unsupported combinators remain refused. The Blood tail hook checks both
captured values, returns next, and leaves the inherited prefix intact.

The matrix distinguishes empty values, outer whitespace, comments,
optional final delimiter and rollback (e.g. standalone Values "1, "
fails while List "[1, ]" succeeds). Original and exact reduced grammar
independently agree on all 1,017 cases (718 accepted, 299 rejected);
reduced means selected closure, not rewritten rules.

    woody peg generate --capture --bindings tools/peg-wode-miniquery-values/bindings.json --namespace-name wood.examples.peg_wode_miniquery_values_generated --start-rule Values --start-rule List --start-rule AnyValue --start-rule FunctionCall tools/peg-wode-miniquery-values/capture.peggy > examples/peg-wode-miniquery-values-generated/generated.blood
    node tools/peg-wode-miniquery-values/oracle.cjs /path/to/pinned/wode /path/to/peggy --check

The first oracle argument may be the exact upstream source file; the same
Git blob identity is verified before executing the trusted reference.
The pinned Blood 0.0.30 (#b47e811c) generated parser passed the full
1,017-case native oracle plus bounded-resource checks, and the same
freestanding WASM oracle returned 1 with no imports in Wasmtime 52.0.1
and a Node WebAssembly host. Generated source SHA-256 is
462223e7c1178098a8a591b1f71e4b12fb655bff133d45e017fa956f5c88aeb8.
The 1,044,191-byte WASM module includes the entire golden corpus and
verification code; it is not a production parser-size measurement.
