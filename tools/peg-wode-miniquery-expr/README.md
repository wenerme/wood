# Wode MiniQuery Expr closure reference (source-only)

The pinned Wode grammar has 53 rules. Main depends transitively on 45,
QueryExpr on 44, and Expr on 43. Because parentheses and CASE recurse
back into Expr, OrExpr, AndExpr, NotExpr, ComparisonExpr, and
ComparisonRightExpr all require the same exact 43-rule closure. A smaller
logical/comparison expression fixture would require changing dependencies;
this reference deliberately does not do that.

`capture.peggy` contains the exact original 43 rule slices from the pinned
Wode Git blob, in original source order, extracted with Peggy 5.1.1 rule
locations. Both trusted initializers are retained separately in
`reference_init.peggy` for executing the reference oracle only. Blood
must bind their semantics explicitly; initializer code is not part of
its grammar input. `origin.json` records source, revision, spans and
hashes. Main/QueryExpr and eight other rules are intentionally omitted.

The corpus compares the original grammar and the exact closure in Peggy
5.1.1. It tests 327 inputs, 281 accepted and 46 rejected, including 48
literal entries from Wode's pinned ast.test.ts Demo, Supported and Eval
arrays (used for parser behavior only, not evaluation). Six start rules:

| Rule | Accepted | Rejected |
|---|---:|---:|
| Expr | 242 | 30 |
| OrExpr | 7 | 2 |
| AndExpr | 6 | 3 |
| NotExpr | 6 | 4 |
| ComparisonExpr | 7 | 1 |
| ComparisonRightExpr | 13 | 6 |

The normalization preserves the existing Values capture tags, ordered
logical children, left-associative arithmetic, comparisons, unary
operators, CASE condition and explicit missing ELSE, exact binary64
words, UTF-16 code units, and distinction between arrays and list AST
nodes. Unknown AST shapes fail the oracle rather than being discarded.
The reference compares parse success and normalized output, not detailed
syntax-error position or expectation diagnostics.

Run:

    node oracle.cjs /path/to/pinned/wode /path/to/peggy --check

`--write` regenerates the exact fixture, manifest, provenance and both
JSON and Blood expectation forms. The 43 lexical binding contracts are
derived from Peggy's AST, reusing function names for the existing
Value/Values hooks. The new hooks are chain, unary, comparison,
comparison-right, between, CASE and keyword semantics.

Static generator review: named plucks in Expr and PrimaryExpr are on
syntactically pure paths with independently scoped referenced rules;
Values retains its previously admitted inherited nested action under
repetition. All other visible semantic sites have direct scoped labels
or existing predicate behavior. The wider grammar uses recursive
references and additional hook semantics, so actual Blood admission and
compiled tests are still required. This directory does not claim Blood
parity, evaluation compatibility, typed MiniQuery AST, production parser
or runtime performance. No Blood compile was run to create this reference.
