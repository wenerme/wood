# Native typed MiniQuery formatter reference

This additive API preserves the native typed AST, not the older
wood.query.expr predicate formatter. No changes to legacy parse,
format, shared query evaluator, or generated parser.

    let ast = wood.lang.miniquery.parse_ast("case when true then f(1,a.b) else null end")?
    let text = wood.lang.miniquery.format_ast(ast)?
    // CASE WHEN TRUE THEN f(1, a.b) ELSE NULL END

format_ast_units returns native ast.Text (raw UTF-16); format_ast
returns strict UTF-8 and refuses a lone surrogate. Both preserve
binary64 bits, including -0. Infinity/NaN are not expressible in
Wode formatting and are explicitly refused. Quoting uses double
quote unless that character is present, then single quote. A string
containing both delimiters is refused, never escaped with invented
syntax. Backslashes, NUL, line breaks, Unicode combining marks and
line separators remain literal code units; the grammar has no escape
processing. Number layout uses Blood's pinned shortest binary64 digits
and plain decimal expansion, following the proven Search shortest
digit approach without introducing a new conversion algorithm.

The native syntax model distinguishes <> from !=, BETWEEN native
bounds from lowered comparisons, CASE absent condition/ELSE from
literal NULL, arithmetic association and logical grouping. Formatting
mirrors Wode formatQuery's canonical parentheses/spacing: comparison
operands are grouped, binary/logic/unary wrap, IN uses parentheses,
plain lists brackets, and CASE/function/ref retain native semantics.
A manual left-nested same-op logical node is refused because the
grammar flattens it. Invalid manual shapes (empty reference/logic/CASE,
IN/BETWEEN/LIKE/IS wrong RHS) are refused. Programmatic TypeScript
aliases == and ! are not present in the native AST, which already
normalizes them as the grammar does.

Strict admission re-parses the candidate with the existing generated
Main parser and compares the exact typed AST, not evaluated truth or
a normalized shared predicate. A typed readback mismatch fails
explicitly. Output/traversal/equality work is bounded. The current
generated parser frame limit means Wode-correct formatted text can
fail readback due to added parentheses: report VerificationLimit,
do not fabricate a syntax mismatch or skip verification. No native
formatter result is admitted solely because it looks plausible.
These are logical work limits, not a proven physical stack/heap safety
certificate for arbitrarily constructed public ASTs. Both current
limits are fixed rather than adjustable caller policy. The strict
readback intentionally retains the existing parser resource policy.
This is not a source-preserving or lossless-trivia formatter.

## Independent reference

Upstream pinned Wode commit 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
formatQuery.ts blob 74d4762dc0098c40872c61ebe8a41e29609159bf,
queryText.ts bdaa29077d1228f73d6fb9b09f00ad396213ffa3,
parser.js 091805a9dbab608335c9ed7321c73871e5195cd3. The oracle checks
actual blob bytes before importing these offline reference modules.

    node tools/miniquery-native-format/oracle.mjs /path/to/pinned/wode --check

Reference expects 242 accepted Main corpus rows: 241 exact Wode
AST format/parse roundtrips and one Infinity refusal. Eleven targeted source cases
add exact CASE absent/explicit NULL distinctions, nested CASE and
negative zero, and quote/backslash/line-break semantics (all roundtrip
exactly). Eighteen manually constructed raw UTF-16 strings add 17
exact cases and one both-delimiters refusal; they include isolated
high and low surrogates and mixed invalid UTF-16. 279 independent
manual binary64 bit cases (edge values plus 256 deterministic patterns)
include 274 exact Number format/parse roundtrips and five nonfinite
refusals. No Wode semantic mismatches were observed in this selected
matrix. Ten additional manual invalid/refusal shapes and selected
idempotence/lone surrogate outputs were independently checked against
Wode. The generated Blood fixture SHA-256:
e6b95a12702396a71accc23087d489fc6f530af2009e42fad81eb6d58f87adbc.

Blood tests compare exact output against Wode, independently check
candidate spelling even if strict readback reaches a documented
resource limit, and fail on any unaccounted syntax or AST disagreement.
A portable importing example requires no evaluator or generator
dependency beyond the existing language library.

## Verification boundary

Scoped verification with pinned Blood 0.0.30 (#b47e811c), current
ownership-first generated hooks, separate importing package:

- `blood check --all-errors` accepted, `blood lint` zero findings.
- `blood test wood.lang.miniquery --engine native`: 18/18 tests
  (all 550 reference cases covered, including explicit refusals and
  source readback resource checks).
- `blood test wood.examples.miniquery_native_format_probe --engine native`:
  1/1 test from an independently importing package.
- Freestanding release `wasm32-unknown-unknown` importing probe:
  268,669 bytes, SHA-256
  `d1ea525ce523a57a54d3de7bc1d41a65533a5171e7933970e287cfb0fecf665c`;
  zero imports, Wasmtime 52.0.1 and Node WebAssembly each returned 1.
- The legacy parser and formatter, generated recognition source and
  semantic hooks remained byte-identical to the input checkout.

No hosted browser or performance timing was performed. The WASM
probe verifies representative native AST semantics, not all 550 native
reference cases in WASM. Resource refusals remain opt-in API limits,
not permission to replace the existing formatter.
