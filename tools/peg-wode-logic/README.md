# Wode logical-rule slices and local pluck inside named captures

This independent Grammar First fixture validates an additional narrow
V2 scoped-hook admission rule required by real Wode MiniQuery.
Pinned Peggy 5.1.1 `report-incorrect-plucking.js` resets active action
context when visiting a labeled node's child. Thus a direct action
pluck is rejected, but a local anonymous pluck in a group/repetition
inside a directly named action label is legitimate.

The generator now admits only such anonymous local picks under an
isolating grouped/repeated/optional node and uniquely owned AST path.
Existing action-free sequence pick, grouping, repetition and rollback
capture logic handles the values; no new generated representation,
no labels exposed into the outer action's lexical map. Named local
labels, direct/unowned pluck, semantic code nested inside that captured
scope, inherited actions/predicates and ambiguous/shared scoped paths
remain explicit errors. This is not complete Peggy lexical scope support.

## Exact upstream rule text and fixture boundaries

From Wode commit 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d, file
`packages/wener-miniquery/src/search/parser.peggy`, Git blob
ad98422e766e9fae8dcd589e9b2273ba47781c51, the fixture includes two
byte-identical source slices:

- [3127,3443): actual OrExpr and AndExpr rules.
- [7957,8166): actual ident_part, KW_OR/KW_AND/KW_NOT, _/__/white rules.

`origin.json` provides upstream and fixture offsets; verify using
`node tools/peg-wode-logic/verify-origin.mjs /path/to/pinned/parser.peggy`.
The composed fixture also contains a clearly marked reduced NotExpr
leaf `$([a-z]+)` and separate LocalMulti/LocalOptional/LocalGroup
rules for testing multiple, optional and grouped picks. Those four
fixture-only rules are **not** Wode grammar and do not demonstrate
full Wode keyword, modifier or parentheses semantics.

The V2 manifest binds seven exact semantic sites to independently
compiled trusted Blood hooks. Wode OrExpr/AndExpr return logical
objects with `type: "logical", operator: "or"|"and", value: children`.
The fixture deliberately lowers only that known object shape to
`Capture.List([Text("logical"), Text(operator), List(children)])`;
leaves remain Text. All fields and child ordering are preserved in
this explicit normalized comparison. It is not byte/object identity,
generic JS object lowering, or a universal AST representation.
Local synthetic result values remain their natural Text/List/Null
types. No JavaScript is interpreted by the generated native parser.

## Independent reference and verification

The Peggy 5.1.1 oracle validates the reviewed composed fixture SHA-256
before compiling it. It independently checks exact Wode logical object
keys/type/operator/children and normalizes only that object shape.
184 input/start pairs (57 accepted, 127 rejected) cover OR/AND
precedence, repeated tails, mixed whitespace, malformed separators,
the reduced leaf, grouped/optional/multiple picks and start selection.
A separate fixed Peggy grammar proves the actual compiler rejects
direct action pluck. Native tests compare recognition and normalized
capture trees plus resource faults; no arbitrary external grammar JS is
executed. The fixture uses caps:[].

    tools/peg-wode-logic/verify.sh /path/to/scratch
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-logic/oracle.cjs

Original recognition, capture, class, delimited, bound/scoped,
and Wode string fixture sources/snapshots stay separate and unchanged.
The next independent search obstacle is inherited label context into a
nested choice predicate (`Item` / `GroupItem`) and object-shaped
domain ASTs; that is intentionally outside this narrow proof.
