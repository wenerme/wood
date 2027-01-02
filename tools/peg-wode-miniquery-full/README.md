# Exact Wode MiniQuery 53-rule reference

The pinned Peggy 5.1.1 source has 53 rules, 47 lexical semantic sites,
one global and one per-parse initializer. This fixture concatenates
every exact rule slice in original order, with separate trusted
reference initializers and recorded origin hashes. No rules or
dependencies are rewritten. The Blood generator consumes only the
structural grammar and explicit trusted binding manifest.

Two independently derived full grammar fixture and manifest hashes agree
with the earlier full-grammar admission probe:
- Grammar SHA256 07c153a16ef781aa5658c5d2931efda86d2c576760d8425cddce945906e30811.
- Binding SHA256 87b224dace4df51f1b372374a39dc5860a12686653e6944db8d655eb5c4ee941.

The original Peggy parser and extracted full grammar agree on 175
deterministic cases across ten allowed start rules (110 accepted,
65 rejected); those starts collectively reach every rule. The
independent oracle also verifies both wrappers against every one of the
272 pinned previous Expr-start expectations. The compiled full grammar
fixture selects representative wrappers plus the eight independently
callable rules outside Main. The separate Main closure fixture tests
all 566 wrapper cases.

| Start | Accepted | Rejected |
|---|---:|---:|
| Main | 52 | 5 |
| QueryExpr | 9 | 3 |
| AliasExpr | 13 | 6 |
| Exprs | 13 | 7 |
| JsonRef | 5 | 10 |
| ilike | 2 | 7 |
| rlike | 2 | 7 |
| as | 4 | 6 |
| count | 4 | 6 |
| __ | 6 | 8 |

The expectation preserves raw sequence and repetition output for Exprs,
JsonRef, as and count rather than inventing ASTs for rules without actions.
Undefined predicate values remain distinct from null. The trusted full
hooks add AliasExpr, ILIKE/RLIKE keyword actions and nonempty whitespace
to the existing independently verified Expr semantics. The named local
pick and semantically pure ordinary labels require the narrowly scoped
generator fixes proven in the alias/Exprs fixture. No other code changes
are needed for generation.

    node tools/peg-wode-miniquery-full/oracle.cjs /path/to/pinned/wode /path/to/peggy --check full
    woody peg generate --capture --bindings tools/peg-wode-miniquery-full/bindings.json --namespace-name wood.examples.peg_wode_miniquery_full_generated --start-rule Main --start-rule QueryExpr --start-rule AliasExpr --start-rule Exprs --start-rule JsonRef --start-rule ilike --start-rule rlike --start-rule as --start-rule count --start-rule __ tools/peg-wode-miniquery-full/capture.peggy > examples/peg-wode-miniquery-full-generated/generated.blood

The generated Blood source is 360,193 bytes, SHA256
65e989444964afaf4bc2274a1794336321e827573db77d112b8a960427d7c262.
This records generator admission and independent JS reference behavior. It does not
claim complete language-level equivalence, syntax-error diagnostic parity,
public typed AST, evaluation, formatting, or performance.

Pinned Blood 0.0.30 check and lint (zero findings), native oracle/resource
tests and Native Release execution passed. The native oracle compares
exact capture and recognition against all 175 full-grammar fixture rows.
Freestanding WASM independently returned 1 in Wasmtime 52.0.1 and Node
24.24.0 with zero imports. Native executable: 450,800 bytes (SHA256
`470690e6ac4555bb2fbf759a4466ed44ee8680dc25523d784217c8999af412d2`);
WASM: 372,770 bytes (SHA256
`dcf391cd6fdf36bd74c6e014808b9f390fc9f597b4d955ef7bbbfa9c22b6cd17`).
These artifacts include the exact expectation corpus and verification.
