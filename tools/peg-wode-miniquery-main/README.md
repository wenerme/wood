# Exact Wode MiniQuery Main and QueryExpr closure

The pinned Wode grammar has 53 rules. Its default Main transitively
requires exactly 45; QueryExpr requires 44, with the same 43-rule
expression closure until the single named-pluck EOF wrapper. This
fixture selects the 45 exact rule slices in the original order, with
all 43 semantic bindings unchanged. The eight unrelated rules are
explicitly excluded; no grammar dependency is substituted.

The original Peggy 5.1.1 parser and the exact closure each produce the
same normalized captures or rejection outcomes as the pinned prior
Expr oracle across its 272 Expr-start cases. Eleven additional
wrapper-boundary rejection cases cover standalone aliases, trailing
tokens, ILIKE/RLIKE (which this grammar does not accept as comparison
operators), and incomplete or trailing CASE expressions.

Each wrapper has 283 inputs: 242 accepted, 41 rejected. The reference
record has 566 cases; generated Blood test expectations hold a single
set of 283 rows to avoid duplicating data, and the oracle invokes both
start rules for every row. All numeric, Unicode, AST ordering and null
semantics remain those of the previous trusted Expr fixture.
The previously verified 327-case Expr fixture is unchanged.

Source/reference verification:

    node tools/peg-wode-miniquery-full/oracle.cjs /path/to/pinned/wode /path/to/peggy --check main

Generation using pinned Woody:

    woody peg generate --capture --bindings tools/peg-wode-miniquery-main/bindings.json --namespace-name wood.examples.peg_wode_miniquery_main_generated --start-rule Main --start-rule QueryExpr tools/peg-wode-miniquery-main/capture.peggy > examples/peg-wode-miniquery-main-generated/generated.blood

The current generator admits 315,406 bytes of generated Blood source,
SHA256 903fbbe4817b8cb482f4977caea57b46249db1895127b57e9914eacfca86c037.
No evaluation,
typed public AST or complete 53-rule grammar claim is implied.

Pinned Blood 0.0.30 check and lint (zero findings), native oracle/resource
tests and Native Release execution passed. The freestanding WASM module
returned 1 in both Wasmtime 52.0.1 and Node 24.24.0 with zero imports.
Native: 610,864 bytes (SHA256
`696ae498deac6823ba29a91a447c7f0c408fc11235bb51b7b5439454290f920d`).
WASM: 587,091 bytes (SHA256
`d079ee4fc2ccad392520039e521c65db4753ca4e0060857eaef1455ff5ff900f`).
Both artifacts include the verification corpus, not merely the parser.
