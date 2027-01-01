# Integrated real Wode Search grammar subset: boolean, keyword, quotes, groups

This fixture is an integration acceptance proof, not a new generator
feature. It combines the existing scoped V2 pure/local pluck, inherited
predicate, direct action, bounded repetition and UTF-16 literal/class
capabilities to generate a substantial actual Wode Search grammar
without rewriting its supported rules.

Pinned Wode revision 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
file packages/wener-miniquery/src/search/parser.peggy, blob
ad98422e766e9fae8dcd589e9b2273ba47781c51. These immutable slices are
preserved byte-for-byte in capture.peggy (origin.json records offsets):

- [2185,3111): Main, Items, Item, GroupItems, GroupItem, EmptyGroup,
  Comment.
- [3112,3754): Expr, OrExpr, AndExpr, NotExpr, ParenthesesExpr.
- [4660,5405): KeywordExpr, keyword, bare_part.
- [6654,6688): delimiter.
- [7237,7956): string, string_to_end, string_char, escape_char, hex_digit.
- [7957,8176): ident_part, KW_OR/AND/NOT, whitespace, EOF.

The ONLY semantic grammar reduction is explicitly marked
ComparisonExpr = KeywordExpr. Field comparison, mentions, range/date/
number/value operations are therefore **not** supported as actual
comparison AST nodes; their text is handled by the reduced keyword/
fallback grammar. A fixture-only newline separates two exact slices.
No supported expression, keyword, string, grouping, logical or
top-level rule is rewritten.

The exact Wode keyword and closed helpers are copied into a separate
reference-only initializer with reviewed wrapping braces. The optional
Peggy 5.1.1 oracle pins both complete fixture and reference initializer
SHA-256 before execution. Native Blood never executes or translates
the JavaScript; all 37 exact semantic site bindings use independently
compiled trusted native hooks and the existing strict V2 manifest.

## Explicit normalized AST comparison

The fixture uses Capture lists for this known Wode domain only:

- keyword → [Text("keyword"), Text(value), List(presentTrueFlags)]
- comment → [Text("comment"), Text(value)]
- parentheses → [Text("parentheses"), List(children)]
- not → [Text("not"), child]
- logical → [Text("logical"), Text(operator), List(children)]

Keyword flags preserve optional field presence exactly: only
negative/exact when true, explicit ordered list negative then exact,
no conflation with absent or arbitrary booleans. Parentheses and
logical child ordering and normalized fields are all checked against
the independent reference; unknown object keys/shapes are rejected.
Recursive native closed(e) follows the original Wode helper
(parentheses true; not child; logical last child; otherwise false)
within the generated parser's bounded depth. Comment trim reuses the
exact independently verified ECMAScript whitespace set. Main and
GroupItems filter only null noise in the verified domain.

This is an explicit fixture-specific domain normalization, not generic
JS-value lowering, byte identity of JS objects, or a public Search AST
package. It also does not implement parseSearch.ts wrapper fast path,
null/undefined input or extreme nesting RangeError fallback; generated
parser resource errors remain typed.

## Reference corpus and evidence

607 distinct input/start pairs (454 accepted, 153 rejected) exercise
actual boolean precedence and NOT, quoted/negative/bare keywords,
unclosed quote, nested/lenient parentheses, adjacency, comments and
trim, unmatched empty-group noise, Unicode escapes/lone surrogates
and reduced field-looking text. A deterministic cross-product of
realistic terms/operators supplements targeted cases.

wode-test-cases.json independently records 30 normalized string-only
expectations from actual pinned Wode search.test.ts blob
44c78b2c41a6ee56426e8a1c1e70211a36980b4e (keywords/comments, logic,
never-throws leniency and NBSP). All 30 are asserted against the
composed independent Peggy reference and included in the native
differential. Comparison and extreme wrapper nesting tests are
intentionally excluded from that upstream expectation claim.
The source blob can be verified with the optional second argument.

    node tools/peg-wode-search-full/verify-origin.mjs /path/to/parser.peggy /path/to/search.test.ts
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-full/oracle.cjs
    tools/peg-wode-search-full/verify.sh /path/to/scratch

Native/freestanding WASM compare the exact normalized captures,
recognition results, typed resource errors, and all 65,536 BMP
trim predicate values. Earlier generated fixtures and generator
implementation are unchanged. Remaining actual full Search
blockers: ComparisonExpr nested actions with nonempty inherited
modifier prefix, field/range/date/number/mention value schemas,
general initializer/typed AST decisions and wrapper behavior.
