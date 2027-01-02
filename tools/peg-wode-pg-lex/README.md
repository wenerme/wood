# Public PostgreSQL lexical facade

`wood.lang.postgres.lex` uses the exact previously verified Wode PostgreSQL
seven-rule numeric/integer/dollar-tag and five-rule trivia/continuation
closures. Both are combined in the original source order through Woody's
explicit grammar bundle generator. Eight public starts share one generated
recognizer, with no PEG parser/compiler dependency, no host capabilities and
no runtime loading. The older standalone capture examples independently
verify the exact capture contracts, including nested/undefined trivia.

The public API is whole-input lexical recognition, not a lexer/token scanner,
SQL parser, database numeric range check, or standard-conforming string
interpreter. TokenKind is the requested lexical rule; Integer is not disjoint
from Numeric. DollarTag means the delimiter alone, not dollar-quoted contents.
Successful token captures equal their original UTF16 lexeme in every pinned
independent fixture; the facade retains original input without a capture
runtime. UTF8 conversion is strict, including unpaired-surrogate refusal.

TriviaRule covers optional sequence, newline string continuation, complete
line comments, nested complete block comments and end-of-input. A syntax
mismatch returns None or false. Typed resource errors include StepLimit,
DepthLimit, InputLimit, InvalidLimits and unexpected generated Invariant;
callers can lower explicit Limits, with depth measured in generated parser
frames, not SQL nesting. The internal generated namespace is not the facade's
public contract.

The reference projection derives public acceptance and lexeme expectations
from the two pinned independent Peggy5.1.1 matrices, no duplicate JSON corpus.
1053 cases: 219 accepted, 834 rejected. Accepted numeric/dollar-tag captures
are independently checked equal to exact input during projection. Regenerate
and compare the checked-in sources:

```
tools/peg-wode-pg-lex/generate.sh /path/to/woody /tmp/pg-lex-generated.blood
cmp /tmp/pg-lex-generated.blood pkg/lang/postgres/lex/generated.blood
node tools/peg-wode-pg-lex/reference.mjs --check
```

Then check/lint/test the public package and independent `examples/postgres-lex`
consumer; build the consumer's freestanding WASM smoke export. The isolated validation workspace contained only this library and its consumer
(no PEG package). Native tests check all 1053 cases, the returned original
lexemes, malformed syntax, strict conversion and all four resource refusals.
The consumer executes natively and in zero-import freestanding WASM. See
`receipts/verified.json`.
