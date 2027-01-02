# Wode MiniQuery AliasExpr and Exprs (reduced dependency)

This narrow compatibility fixture preserves the exact original AliasExpr,
Exprs, Expr, as, and 14 Value closure rules from the pinned 53-rule Wode
grammar. It explicitly substitutes OrExpr = Value (one inserted rule,
recorded separately in provenance). It is not a complete expression parser.

The two admission extensions address actual full-grammar blockers:
a named local pick below a directly named, uniquely owned and isolated
capture whose entire structural RHS has no inline semantics, and ordinary
labels at a semantically pure rule root or its immediate Sequence children.
No capture emitter behavior changes; the existing grammar checker
validates reserved/duplicate names. A name in the local picked RHS is
not exported to the outer action manifest.

The independent Peggy 5.1.1 full-vs-reduced oracle passed 692 cases
(472 accepted, 220 rejected). It includes optional aliases, ordinary
labels preserving sequence output, repeated commas, rollbacks, comments,
keyword boundaries, and exact mixed-case AS matching. Blood 0.0.30
(#b47e811c) native oracle and resource checks passed (2/2), and the
freestanding 692,390-byte golden verification WASM module returned 1
in both Wasmtime 52.0.1 and Node WebAssembly with no imports. This
is verification code plus fixtures, not a production parser size.
Generated source SHA-256:
b755e7a4626f95eb808aaa7e019e6cb08c1a99a387a2cebc33bc0fcc5b0b3588.

An independent full-grammar admission probe against all 53 exact Wode
rules and 47 lexical hook sites first rejected the local named pick
in AliasExpr. Omitting AliasExpr exposed the independent ordinary
labels in Exprs; omitting both admitted all remaining 51 rules. With
these two narrow changes the complete 53-rule manifest emits native
Blood source. This is generator admission evidence only, not full
semantic hook implementation or full-parser execution.

    woody peg generate --capture --bindings tools/peg-wode-miniquery-alias-exprs/bindings.json --namespace-name wood.examples.peg_wode_miniquery_alias_exprs_generated --start-rule AliasExpr --start-rule Exprs tools/peg-wode-miniquery-alias-exprs/capture.peggy > examples/peg-wode-miniquery-alias-exprs-generated/generated.blood
    node tools/peg-wode-miniquery-alias-exprs/oracle.cjs /path/to/pinned/wode /path/to/peggy --check

The first oracle argument may instead be the exact upstream source file.
