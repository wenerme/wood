# Exact ASCII-pattern insensitive literals and Wode SQLite keywords

Peggy 5.1.1 literal matching is not regexp case folding.
At pinned upstream commit b4014fd62ce8ba46866bb19a648b09fceb91f8cd,
lib/compiler/passes/generate-bytecode.js `literal` and
lib/compiler/passes/generate-js.js `MATCH_STRING_IC` lower the
pattern and the original-width UTF-16 input substring using ECMAScript
default `String.prototype.toLowerCase()`, compare, then consume the
original literal's number of code units. The value is the original
matched input, not lowercased text.

The admitted pattern subset consists entirely of ASCII code units.
Under Unicode 17.0 default case conversion, the only non-ASCII scalar
whose lowercase is entirely ASCII is Kelvin sign U+212A, mapping to
k. The unconditional dotted-I mapping contains a non-ASCII combining
dot; locale-specific mappings are not active. The only language-neutral
conditional mapping is Greek final sigma and cannot produce ASCII.
Official sources: [ECMAScript toLowerCase](https://tc39.es/ecma262/2026/multipage/text-processing.html#sec-string.prototype.tolowercase)
and [Unicode 17 SpecialCasing](https://www.unicode.org/Public/17.0.0/ucd/SpecialCasing.txt).
The optional `lowercase-proof.cjs` exhaustively scans all 1,114,112
Unicode code points (including surrogate code-unit values) using Node
24.24.0 / Unicode 17.0, independently checking that external ASCII
preimage and the actual Peggy literal/regexp distinction. Therefore the
ASCII pattern comparator matches ASCII uppercase/lowercase equivalents
and Kelvin only for k/K, consumes the exact original UTF-16 width,
and preserves input capture. Long s and Turkish dotted/dotless I do
not match ASCII s/i; supplementary or unpaired surrogate input does
not match ASCII. Non-ASCII pattern units are explicitly unsupported
(including Kelvin, Turkish dotted I, and supplementary letters) rather
than approximated; this is independent of the character-class subset.
No full Unicode case folding or locale-dependent behavior is claimed.

Peggy's merge-character-classes optimizer can convert adjacent
single-character i-literal alternatives to regexp classes, whose
matching semantics differ (e.g. 'k'i accepts Kelvin directly, but
'k'i / 's'i does not). This generator conservatively refuses a
potential singleton i-literal merge through direct alternatives, rule
aliases, text wrappers or collapsed choices. It performs this additional
bounded fixed-point analysis only if the grammar contains a singleton
i-literal. Some safe merge interactions are refused; existing class
optimizer limitations remain separate. No regexp optimizer emulation
or changes to prior case-sensitive generated snapshots.

## Actual Wode keyword family

From pinned Wode commit 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
the fixture includes byte-identical slices of:

- SQLite tokens.peggy [1191,1362): CURRENT_DATE_TIME and identifier classes.
- SQLite query.peggy [7052,7566): Q_SELECT through Q_ALL, including
  canonical DISTINCT and ALL action returns.
- SQLite expressions.peggy [6814,6920): pattern_operator, which uses
  the actual `op.toUpperCase()` action.

The original source paths, Git blob hashes, offsets and composed
fixture offsets are in origin.json. The appended direct literal,
astral-offset and prefix test rules are explicitly synthetic, not
Wode source. The V2 manifest binds three exact source action sites;
the trusted Blood uppercase hook is exact for the accepted ASCII
or Kelvin input set, including preserving Kelvin in LIKE. Results
are actual Capture Text/List/Undefined values; no object normalization
or broader SQL grammar compatibility is claimed.

## Reproducible verification

    node tools/peg-wode-keywords/verify-origin.mjs /path/to/pinned/wode
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-keywords/lowercase-proof.cjs
    PEGGY_MODULE=/path/to/peggy node tools/peg-wode-keywords/oracle.cjs
    tools/peg-wode-keywords/verify.sh /path/to/scratch

The optional reference scripts use only known reviewed grammars, and
the keyword oracle checks the exact SHA-256 fixture before compiling
it with Peggy 5.1.1. 782 input/start pairs (92 accepted, 690 rejected)
cover all 128 ASCII code units for each of k/s/i, Unicode and lone
surrogate cases, multi-unit/empty/control literals, supplementary
input offsets, actual mixed-case keywords, identifier boundaries,
canonical keyword results, Kelvin uppercase behavior and prefix captures.
Native and freestanding WASM compare exact UTF-16 values and resource
faults. Other generator fixture directories and snapshots are preserved.
