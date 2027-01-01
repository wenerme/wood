# First exact Wode MiniQuery rule-family proof: search quoted strings

This fixture is not a rewritten grammar. It is the exact contiguous
719-byte slice [7237,7956) of
`packages/wener-miniquery/src/search/parser.peggy` in
wenerme/wode commit `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`,
Git blob `ad98422e766e9fae8dcd589e9b2273ba47781c51`.
The fixture includes the five-rule dependency closure `string`,
`string_to_end`, `string_char`, `escape_char`, `hex_digit`.
The upstream file's other rules, helper initializer and unrelated
syntactic/semantic dependencies are not included. No rule text in the
slice is rewritten or supplemented.

`origin.json` records immutable provenance. With an authorized
upstream checkout, verify the Git blob hash and exact byte slice:

    node tools/peg-wode-string/verify-origin.mjs /path/to/wode/packages/wener-miniquery/src/search/parser.peggy

The existing V2 lexical generator accepts this unchanged source directly.
The twelve action sites have exact byte/body/kind/ordered labels in
`bindings.json`. Nine ordinary escapes share a separately compiled
trusted native hook; two string joins share another; the Unicode escape
uses a third. The native hook implementation preserves UTF-16 code units,
including escaped/raw lone surrogates, and joins child captures exactly
in input order. No JS string escape decoder, runtime API, source code
rewriting, initializer, arbitrary code execution or extra generator
feature is introduced. The hook package is caps:[].

The optional pinned Peggy 5.1.1 oracle verifies the exact SHA-256 of
the extracted source BEFORE running the trusted reviewed reference.
475 input/start pairs (283 accepted, 192 rejected) cover every ASCII
code unit as a raw character and closed quote body; open/closed quote
behavior; escaped tab/newline/control, Unicode hex and surrogate
units, malformed escapes, raw Unicode and all five allowed starts.
Expected values are UTF-16 code units, not JS JSON serialization,
preserving lone surrogates. Native generated tests separately verify
resource failures and invalid start rule remain typed.

## Reproducible verification

    tools/peg-wode-string/verify.sh /path/to/scratch
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-string/oracle.cjs

This independent fixture does not change original recognition, capture,
class, delimited, or bound/scoped semantic examples or their snapshots.
The proof is strictly a lexer/rule-family proof, **not** a full search
or MiniQuery parser, AST evaluator or SQL engine.

## Syntax-only inventory and next concrete boundaries

`audit-scopes.cjs` inspects all 20 pinned upstream grammar blobs using
Peggy's grammar parser only. It never calls generate, loads imports
or executes opaque blocks. `scope-audit.json` captures actual counts
at the same Wode revision. The inventory reports 1,269 rules, 1,133
actions (156 nested), 82 semantic predicates (64 direct action
elements, 13 nested in actions, 5 outside actions), 1,573 named labels
(1,559 immediate action-body labels, 14 other), 453 plucks, 963
case-insensitive literals, one dynamic bound, 8 per-parse and 7
top-level initializers. These are syntax counts, not accepted-rule or
compatibility coverage estimates.

For search specifically, the full grammar has 40 rules, 51 actions
(4 nested), 3 predicates (2 nested), 49 named labels, 10 plucks and
an initializer. Actual missing semantics:

- `OrExpr` / `AndExpr`: local pluck inside a direct labeled
  repetition/group, then typed logical result construction.
- `Item` / `GroupItem`: inherited label `e` visible to a predicate
  inside a grouped choice, not merely a direct action sequence prefix.
- `ComparisonExpr`: nested action scopes and object-shaped results;
  must preserve lexical environment and intentional field semantics.
- `ParenthesesExpr`: direct predicate and action can use V2-like
  capture scope, but its GroupItems result depends on the above.
- PostgreSQL token grammar: initializer state, case-insensitive
  literals, `string_literal` dollar-tag nested predicates, dynamic
  exact bound and nested actions; PromQL includes initializer imports
  and AST object/array result construction.

The next small step should use actual Wode nested-group pluck or
inherited-label predicate fixtures rather than claim generic
JavaScript action parity.
