# Wode MiniQuery wrapper compatibility (reduced dependency)

The fixture preserves exact original QueryExpr / Expr named-pluck
rule bodies and the existing 14-rule exact Value closure. It substitutes
one explicitly documented dependency, OrExpr = Value. This is **not**
the full Wode expression parser. Provenance records the sole inserted
rule separately from the verified upstream source slices.

The offline oracle verifies the pinned Wode Git blob before invoking
the reviewed exact grammar with Peggy 5.1.1, compares original and
reduced QueryExpr/Expr behavior on a constrained simple Value corpus,
and emits independent fixture cases. All 376 reference cases matched
(352 accepted, 24 rejected). It tests named capture return values and
outer whitespace/comment handling, not operators or arbitrary
expression grammar.

    woody peg generate --capture --bindings tools/peg-wode-miniquery-wrapper/bindings.json --namespace-name wood.examples.peg_wode_miniquery_wrapper_generated --start-rule QueryExpr --start-rule Expr tools/peg-wode-miniquery-wrapper/capture.peggy > examples/peg-wode-miniquery-wrapper-generated/generated.blood
    node tools/peg-wode-miniquery-wrapper/oracle.cjs /path/to/pinned/wode /path/to/peggy --check

The first oracle argument may instead be an exact source file; the
same Git blob identity is verified. The native hooks reuse the exact
previous Value fixture semantics. Native and freestanding WASM
verification must use the new generated source.
