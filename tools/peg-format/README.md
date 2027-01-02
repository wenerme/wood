# Ordered-choice grammar formatting

The previous grammar formatter normalized only whitespace next to rule
definition equals signs. This increment adds deterministic safe choice
separator formatting while preserving the existing
`wood.peg.format_rule_headers` API. Woody `peg fmt` uses the new
`wood.peg.format_grammar` API.

- Inline `'a'/'b'` normalizes to `'a' / 'b'`.
- Existing CR, LF, CRLF and blank lines remain unchanged. For a separator
  on its own line in a root rule, align the slash at the rule line's
  original ASCII indentation plus two spaces. A rule that begins after
  another token on the same line is not an indentation anchor.
- Nested choice indentation is not reflowed; normalize only same-line
  horizontal spacing next to its slash.
- If comments or Unicode trivia occur around a separator, leave that
  complete gap byte-identical. Preserve all literal, character class,
  raw code, semantic predicate and initializer text.
- No imported module or embedded action is executed, and no source
  file is modified by Woody's stdout-based formatter.

## Token layout and public AST boundary

The pinned Peggy grammar parser and Wood both elide some transparent
group nodes. Consequently child AST spans may not include parentheses;
using the gap between adjacent AST expressions as a literal slash
position is incorrect (e.g. `('a'/'b')/('c'/'d')`). The formatter
collects exact private source-only choice-token layouts during parsing,
at the actual slash token and trivia boundary, with top-level rule
identity. Normal parse does not record choice layouts. The public AST,
location semantics, generator inputs and generated parser source
are unchanged. Formatter edits are sorted and checked for overlap;
the output is reparsed before returning.

This is a conservative formatter increment, not a whole-grammar
pretty-printer. Sequence reflow, comment indentation, action-language
formatting, Unicode trivia normalization and arbitrary code formatting
remain outside its contract.

## Verification plan

Native tests exercise exact formatting and idempotence, structural AST
equivalence, opaque host text, nested and transparent groups, comments,
Unicode, CRLF, and the former header-only behavior. An external package
probe exercises the portable formatter in the existing freestanding
WASM smoke; Woody's command test checks stdout.

The optional independent reference checks exact pinned Peggy 5.1.1
parser/peg.js blobs and the Wode 20-file corpus SHA provenance before
using the grammar-description parser only:

    node scripts/check-peg-format-reference.mjs target/woody /path/to/wode /path/to/peggy

For each source and synthetic control it checks exact syntax AST
equivalence (all semantic fields including opaque code strings),
idempotence, and preservation of all non-horizontal source bytes.
It additionally compares the expected separator edit using Peggy
UTF-16 child spans where those spans are unambiguous. Transparent
group delimiter spans are counted separately; exact grouped controls
verify the omitted-parenthesis case. No arbitrary grammar code runs.
Record changed corpus files, exact choice-gap counts and skipped spans
only after the actual reference check passes.

## Verified native and reference result

At Wood baseline `8af9bbd` with pinned Blood 0.0.30, the scoped check
and lint passed with zero findings. Native tests passed in all three
packages: PEG 82/82, Woody 25/25 and external probe 1/1. The actual
Woody native release binary passed the independent Peggy5.1.1 reference:
13 exact synthetic controls, all 20 pinned Wode files already canonical,
1,269 choice gaps (1,264 independently matched, five transparent-group
span ambiguities explicitly skipped, eight complex gaps preserved).
The oracle additionally perturbed 51 safe direct choice gaps across 17
real Wode files; every formatted result restored its original bytes.
Exact syntax AST equivalence, idempotence and nonhorizontal-byte
preservation were verified in each case. The existing separate syntax
AST oracle also passed 20/20, 1,269 rules, 16,312 nodes and 22,207 span
comparisons. These are syntax/formatting results, not code execution or
complete Peggy generator semantics.


The freestanding `wasm32-unknown-unknown` parse/format smoke built
successfully, had zero imports and returned 1 in Wasmtime 52.0.1.
[Actual verification receipt](receipts/verified.json),
[Peggy format corpus output](receipts/peggy-format.json) and
[ordinary AST compatibility log](receipts/peggy-native-ast.log) retain
the measured evidence.
