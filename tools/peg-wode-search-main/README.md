# Pure anonymous pluck in scoped V2 and real Search Main/Item closure

The existing action-free capture emitter supports anonymous pluck.
Scoped V2 previously refused all unowned labels, including action-free
@Comment _ alternatives in the actual Wode search grammar. The
new admission traversal starts at each rule root, stops at every
Action, and marks only anonymous picks on uniquely owned structural
paths. It refuses named/ordinary labels, shared paths or overlap
with an already owned action scope. Actions beneath a pure path
still use their independent existing lexical validation. The pass
cannot authorize any Action-descendant pluck; those remain subject
to the prior local scoped rules. No new emitter, public API,
manifest version, implicit lexical context or arbitrary host
execution is introduced.

## Actual Wode source closure

Pinned Wode revision 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
file packages/wener-miniquery/src/search/parser.peggy, blob
ad98422e766e9fae8dcd589e9b2273ba47781c51. These source slices
are byte-identical:

- [2185,3111) Main, Items, Item, GroupItems, GroupItem, EmptyGroup,
  Comment.
- [8066,8166) _ / __ / white.
- [8167,8176) EOF.

Only Expr is an explicitly marked reduced fixture rule: a lowercase
keyword or one simple lowercase parenthesized keyword. The entire
actual Main/Item/GroupItem closure is otherwise unchanged, including
the local pluck, inherited boundary predicate, empty group handling,
fallback keyword and null/noise filtering.

The reference-only initializer contains the exact Wode keyword
[1557,1741) and closed [1840,2055) helpers in a pure wrapper.
Neither the initializer nor opaque code is emitted or executed by
native Blood. The independently compiled trusted hooks implement
the exact reduced domain. The optional Peggy reference checks both
reviewed fixture and reference-only initializer SHA-256 before
execution, never external grammar code or modules.

The fixture explicitly normalizes only these known result shapes:

- keyword/comment objects → [Text(type), Text(value)]
- parentheses objects → [Text("parentheses"), List(children)]

All actual object fields and child ordering in this reduced domain
are checked by the independent normalizer. Main/GroupItems filter
only null noise because Item/GroupItem produce objects or null in
this domain; unexpected capture shapes are a typed semantic fault.
This is not generic JS object/Boolean conversion or a full Search
AST/Expr implementation. Actual comparison, date, numeric, complex
parentheses/operator/keyword semantics remain outside the reduced
Expr proof.

Comment uses exact ECMAScript trim semantics. All 25 WhiteSpace +
LineTerminator code points are BMP; the reference exhaustively scans
all 1,114,112 code points and checks that set. The native test
exhaustively checks every one of the 65,536 UTF-16 units against the
independent set, preserving non-trim Unicode/surrogate data.

## Independent verification

528 input/start pairs (413 accepted, 115 rejected) cover complete
Main and Items behavior, actual Item/GroupItem anonymous pluck,
comments and incomplete comments, whitespace and lenient fallback,
unmatched/empty parenthesis noise, inherited closed boundaries,
direct GroupItem and EmptyGroup starts, reduced Expr and all
ECMAScript trim values plus nearby non-whitespace/control/surrogates.
Native tests separately check resource errors remain typed.

    node tools/peg-wode-search-main/verify-origin.mjs /path/to/pinned/parser.peggy
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-main/oracle.cjs
    tools/peg-wode-search-main/verify.sh /path/to/scratch

The exact source provenance, fixture offsets and source/body/labels
manifest are checked in. All original generation APIs and old
fixture snapshots are preserved. This is a meaningful full
Main/Item closure proof with reduced Expr, not full MiniQuery
compatibility.
