# Wode finite binary64 Number.spelling contract

The pinned Blood v0.0.30 official source at commit
c28f09053cb2fdabfd3bd6ee6aa8222ad3614309:
- std/text/f64.blood blob 2a7dd2327ece9fea047a668baf1395375b38b677
- std/text/float.blood blob 997abc5f91663118244959df34d91109857a19f7

The public std.text.push_f64_shortest_compact implements nearest
shortest exact roundtrip binary64 digits (ties-to-even in the pinned
Żmij implementation). Its layout differs from ECMAScript String
(number), e.g. fixed/scientific thresholds and a missing positive
exponent sign. The candidate reads these exact decimal digits and
changes only notation to JS thresholds: fixed for 1e-6 <= |x| < 1e21,
otherwise one leading digit and explicit exponent sign; no new
floating arithmetic or rounding. Wode's formatSearch explicitly
spells -0 as "-0", while all other finite values use String(value).
The candidate also parses its own spelling and verifies all bits.

4566 distinct finite binary64 bit patterns from deterministic random
bits, neighboring exact powers of two and ten, subnormal/normal
boundaries, safe integer thresholds, signed zero, and the finite
previous Wode number parse corpus. Expected text from Node 24.24.0
ECMAScript String with Wode's signed-zero rule. Exact output, not
numerical tolerance. This is representative cross-runtime validation,
not exhaustive proof of all 2^64 bit patterns.

    node tools/peg-wode-number-format/oracle.cjs

The isolated digit-layout implementation was verified with the actual
pinned compiler: check/lint0, Native test, optimized Native execution
exit 0, freestanding WASM mismatch count 0 with no imports. This
example is now wired to the same implementation through public
wood.lang.search.Number.spelling rather than duplicating the algorithm.
Actual public integration: Native test 1/1 (4566 exact vectors), optimized Native executable exit 0, freestanding WASM mismatch count 0 and no imports (477700 bytes).
