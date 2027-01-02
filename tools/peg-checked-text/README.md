# D2 checked predicates in a narrow inherited UTF16 text capture

Additive V4 scoped manifest, with V1/2/3 retained as before. A checked
predicate record has kind `checked_positive_predicate` or
`checked_negative_predicate`, exact source body/byte span/function name,
ordered lexical labels and mandatory `cost_label` (one of those labels).
The native callback receives input, current UTF16 position, and borrowed
ordered captures. Its typed `Option<bool>` makes None a SemanticHookFailed
error, not false; the callback must be a bounded operation O(cost-label UTF16
length). Before invoking it, the generated code verifies that cost capture is
Text, charges a step plus its UTF16-unit length from the shared budget. The
contract does not interpret arbitrary JavaScript. Ordinary V2/V3 predicate
callbacks and generated output remain unchanged.

Direct checked predicates are admitted inside an ordinary scoped action.
The new inherited case is **only** a uniquely owned direct labeled capture
of the exact AST Text -> ZeroOrMore -> optional Group -> Sequence with two
children: a checked negative predicate followed by a non-Unicode Class.
This is the actual Wode `content:$(!{...} [^\\0])*` shape; no nested actions,
new labels, alternate paths, generic repetition/choice or dynamic bound in
the text capture are admitted. The preceding ordered lexical labels are
borrowed, unchanged. Each iteration evaluates the fallible predicate and
charges its text comparison cost before running the consuming class. The
loop stops on normal predicate/class mismatch, checks NonProgress and shares
depth/step limits. It emits one final charged original UTF16 text capture,
not a list of all intermediate child captures. Ordinary dispatchers for
owned special nodes fail closed if accidentally invoked. The exact count
from D1 can follow this action child independently via V4.

`prepare.mjs` projects the existing independently verified seven-rule exact
Wode PostgreSQL `string_literal` oracle in `tools/peg-wode-pg-dynamic` into
V4 bindings and an independent standalone test inventory, without executing
any grammar code. It checks the exact prior closure/golden hashes. The
reviewed predicates compare `tag` at the parser's current UTF16 position;
negative predicate sees [tag], positive predicate [tag,content]. Both use tag
length cost. The exact count of the final tag uses D1 immutable labels. The
original simple string and concatenation actions are mapped to trusted fixed
Blood hooks retaining the original semantics. No grammar rewrite, no host
initializer execution, no arbitrary host code compiled or evaluated.

```
node tools/peg-checked-text/prepare.mjs --check
woody peg generate tools/peg-wode-pg-dynamic/string_literal.peggy --capture --bindings tools/peg-checked-text/bindings.json --namespace-name wood.examples.peg_checked_text_generated --start-rule string_literal
```

The independent prior oracle has 230 exact cases (135 accepted, 95 rejected),
including tag overlap, Unicode and NUL, standard quoted continuation and
malformed strings. Standalone fixture includes a long tag-prefix near-miss
low-step-budget control and malformed hook-contract checks. Actual generated standalone `examples/peg-checked-text-generated` verifies
all 230 independently pinned whole-input recognition and UTF16 capture cases,
including the long tag-prefix budget control, and executes natively and in
zero-import freestanding WASM. Exact V4 generation of this one seven-rule
closure now succeeds. No public full-string facade or full SQL claim is made.
Scope regression verifies V1/V2/V3 prior generated source identity (34 entry
checks, 33 unique fixtures including D1 and signed/unsigned SQLite), and
source/label/cost/shape refusal. Separate actual generated
`examples/peg-checked-failure-generated` fixture checks nested negative hook
None, direct positive hook None and non-Text cost capture in recognition and
capture; all explicitly fail and never enter fallback. This fixture has no
Peggy semantic parity claim because its native typed hook intentionally
refuses. See `receipts/verified.json`. Future support for other inherited predicate shapes
requires separate tests and plans.
