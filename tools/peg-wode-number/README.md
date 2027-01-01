# Exact Wode number semantics: feasibility probe

This isolated portable receipt proves representative pinned Blood
0.0.30 std.num.parse_f64 against Node 24.24.0 ECMAScript Number and
the exact Wode number rule from commit
52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d, blob
ad98422e766e9fae8dcd589e9b2273ba47781c51. The trusted Peggy 5.1.1
fixture consists of the original literal helper and number rule,
with only wrapping braces/newline as specified in origin.json.
The oracle verifies its hash before compiling; no arbitrary code is run.

486 distinct admitted decimal strings, 435 finite and 51 nonfinite:
signed zero, leading zeros and .5, subnormal and normal boundaries,
overflow and underflow, exact midpoint and above/below midpoint,
2^53 rounding, varied mantissas and exponents, and up to 4096-digit
mantissas/exponents. Compare all binary64 bits, not tolerances.
Check Wode's actual finite Number versus original-text fallback
for nonfinite values. The wrapper is fixture-specific; neither a
new generic decimal parser nor a full ECMAScript Number grammar.

    node tools/peg-wode-number/verify-origin.mjs /path/to/pinned/parser.peggy
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-number/oracle.cjs
    tools/peg-wode-number/verify.sh /path/to/scratch

Actual evidence: Blood 0.0.30 check/lint0, native test pass,
optimized native exit0, freestanding wasm32-unknown-unknown
Wasmtime export mismatch count 0.
