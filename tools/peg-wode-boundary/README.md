# Inherited lexical predicate boundary (real Wode reduced proof)

The scoped V2 generator admits a new narrow path: an anonymous
recognition-only Sequence, Choice or Group under an unlabeled direct
action-body child may contain semantic predicates that borrow exactly
the surrounding previously captured named-label prefix. No new labels
are introduced in this path. Each participating AST path node must have
a unique parent; a shared ancestor or predicate is refused. The
manifest must name the exact ordered prefix, not any later label.
Semantic predicates hidden inside captures, repetitions, optionals,
lookahead wrappers or other unsupported paths remain unowned and cause
generation failure. Nested actions, new named labels and ambiguous
inherited lexical contexts are still unsupported.

Generated private `peg_s*` helpers exist only for admitted inherited
paths, take the immutable borrowed NamedCapture vector explicitly,
and share the recognition step/depth budget. Ordinary branches call
the existing recognition path; sequence position is local and ordered
choice retries from its original position. Predicate results consume
nothing, negative predicates invert truth, and typed resource faults
propagate. No ambient label state, source translation, arbitrary JS
evaluation or new public hook signature is introduced. Existing direct
V2 examples emit no inherited helpers and retain their exact snapshot.

## Actual Wode slice and explicit reduced semantics

Pinned Wode commit 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
file packages/wener-miniquery/src/search/parser.peggy, Git blob
ad98422e766e9fae8dcd589e9b2273ba47781c51. The fixture includes these
unchanged byte slices:

- [2523,2593): actual Item alternative RHS.
- [2846,2916): actual GroupItem alternative RHS (identical text).
- [8106,8166): actual __ and white dependencies.

The exact upstream reference-only `closed(e)` helper [1840,2055)
is in reference_init.peggy, with a pure initializer wrapper. It is NOT
part of the Blood grammar and never executes in native Blood.

The full Item/GroupItem rules are not included. The composed fixture
uses a clearly marked reduced Expr leaf that returns only keyword and
parentheses variants, synthetic outer rules returning the untouched
tail, plus a negative/positive sequence alternative whose first path
consumes a prefix before predicate failure; that path must roll back
before trying the second alternative. Fallback choice cases prove
the failed boundary does not consume the tested input. Exact slice
bytes, offsets and fixture/reference hashes are in origin.json.

The native V2 manifest binds every site to an explicit trusted Blood
hook, with inherited closed predicates requiring prefix [e].
Reference Expr actions return only the reduced objects
`{type:"keyword"|"parentheses",value:rawText}`; independent oracle
normalization and native hooks both represent only these known shapes
as tagged `[Text(type),Text(value)]`. This is explicitly normalized
domain comparison, not general object or Search AST parity. The
native predicate implements the actual closed(e) result on those two
variants only. Wode's real recursive not/logical expression variants
and broader Item fallback semantics remain future work.

## Verification

The optional pinned Peggy 5.1.1 oracle checks BOTH the exact reviewed
fixture and exact reference-only initializer SHA-256 before executing
the reference. It does not run external grammar JS or load modules.
216 input/start pairs (94 accepted, 122 rejected) validate inherited
prefix truth conditions, ordinary whitespace/comment/end/lookahead
boundaries, closed-expression juxtaposition, ordinary keyword failure,
untouched remainder, fallback rollback, negative/positive predicates
after a consumed prefix, and direct boundary start rules. Native tests
separately verify that resource budget exhaustion along this path is
never converted to normal rejection.

    node tools/peg-wode-boundary/verify-origin.mjs /path/to/pinned/parser.peggy
    tools/peg-wode-boundary/verify.sh /path/to/scratch
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-boundary/oracle.cjs

All other generated fixtures are preserved. This proves a real
inherited-label boundary alternative with reduced lexical dependencies,
not full Wode Search or general inherited scope.
