# Wode Search comparison and borrowed-prefix nested action

Pinned Wode commit 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
parser.peggy blob ad98422e766e9fae8dcd589e9b2273ba47781c51.
The actual ComparisonExpr, field, mention, ident and previous Search
closure are byte-preserved as recorded in origin.json. Only value and
range are reduced to textual values and digit-pair textual endpoints;
date, number conversion, open ranges, interval boundaries and complete
value tokenization are outside this claim. Added synthetic rules test
optional prefix presence, choice rollback and typed hook faults.

The reference-only initializer is the exact original OPERATORS,
keyword, closed and literal helper block. Peggy 5.1.1 checks hashes
before compiling this reviewed fixture. Native Blood binds 51 explicit
semantic sites, not JavaScript. Nested hooks borrow a read-only
inherited label vector and own local labels; ordered manifest names
are inherited then local. The optional modifier is checked even when
the original inner action does not inspect it. Outer hooks retain
ownership of modifier and final capture. Unsupported ownership paths,
combined inherited predicates and deeper inherited actions fail closed.

Normalized fixture-specific shapes supplement the prior Search shapes:
- compare: [type,field,operator,value,presentTrueFlags] (mention then negative).
- literal: [type,text,formatPresenceList].
- reduced range: [type,minimum,maximum].
Reference normalization rejects unknown keys, preserves presence and
checks actual known fields. This is not generic JS object identity.

878 distinct input/start pairs (718 accepted, 160 rejected), including
30 existing Wode non-comparison goldens and five independent comparison
goldens from the same Wode test blob. Added comparison/operator
cross-products, optional modifiers, mention qualifier, range, logical
context, rollback with absent/present prefix. Host fault cases are
separate (not Peggy parity). No external grammar execution.

    node tools/peg-wode-comparison/verify-origin.mjs /path/to/pinned/parser.peggy /path/to/search.test.ts
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-comparison/oracle.cjs
    tools/peg-wode-comparison/verify.sh /path/to/scratch
