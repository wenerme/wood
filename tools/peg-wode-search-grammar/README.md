# Exact Wode Search grammar rule closure

This fixture uses the entire original pinned Search rule section,
bytes [2185,8176) from wenerme/wode commit
52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
packages/wener-miniquery/src/search/parser.peggy, blob
ad98422e766e9fae8dcd589e9b2273ba47781c51. No reduced, rewritten or
synthetic grammar rules. The exact original initializer is separate,
reference-only. SHA-256 is checked before compiling the reviewed
fixture in trusted Peggy 5.1.1. Blood binds 54 exact semantic sites
to compiled native hooks; it does not run or translate JavaScript.

## Domain-specific normalized comparison

The prior keyword, group, comment, logic, not and comparison
representations are unchanged. Literal representation explicitly
preserves optional format as a presence list (mention/date/date-time).
Finite Number uses [Text("f64"), four unsigned 16-bit Integer words
in big-endian bit order]. This covers negative zero, round-to-even,
subnormal and large values without numeric tolerance; nonfinite
Number preserves original raw text exactly as Wode does. The
independent number feasibility probe covers 486 admitted decimal
strings against exact original Wode number rule and JS Number bits.

Plain range: [Text("range"), minimum, maximum].
Interval: [Text("range"), minimum, maximum, minimumExclusiveBoolInt,
maximumExclusiveBoolInt]. Both explicit bools are present, including
false. Missing or open endpoint is Capture.Undefined, not Null or
omission: the original JS action explicitly returns an undefined
property. The Wode test expectation normalizer records this distinction
even where Jest-style toEqual considers undefined properties absent.
Reference normalizer rejects unrecognized keys and checks known domain
fields; this is not a generic JS object or numeric schema lowering.

1256 distinct input/start pairs (1050 accept, 206 reject) exercise
full grammar and direct field/range/range_end/mention/value/
interval_value/interval_end/date/number/ident starts. Thirty earlier
Wode non-comparison goldens plus 45 full comparison/date/range goldens
(75 unique test expectations; 5 earlier comparison cases overlap)
are independently transcribed from the pinned search.test.ts blob
44c78b2c41a6ee56426e8a1c1e70211a36980b4e.

    node tools/peg-wode-search-grammar/verify-origin.mjs /path/to/pinned/parser.peggy /path/to/pinned/search.test.ts
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-grammar/oracle.cjs
    tools/peg-wode-search-grammar/verify.sh /path/to/scratch

This covers the actual grammar's rule closure with explicit native
trusted semantics; it does not implement Wode parseSearch wrapper
policies (including extreme nesting), formatSearch, optimization, or
a production public Search AST or generic initializer/action runtime.
Resource budgets are explicit and may refuse inputs outside limits;
reference parsing alone does not establish wrapper/API compatibility.

The oracle harness in this checkout removes exactly 20 insignificant trailing
spaces from the independently compiled reference harness. Only the two
reviewed source hashes are admitted by the benchmark input guard, and the
receipt records the actual original source used in timing. The generated
parser and all reference grammar byte hashes remain unchanged.
