# Strict Wode-compatible typed Search formatting subset

Pinned Wode revision 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d,
packages/wener-miniquery/src/search/formatSearch.ts, blob
de3b435a1cf5528585bde65fa066c6a734fc1a19, source SHA256
ed78b7629f0487c4fca693ebffd5fc378f109684d1481b8c5278cf5f2af816a2.
The original source is copied verbatim. prepare-reference.mjs
verifies the blob and SHA256, strips TypeScript types and injects
the trusted parser and match dependencies into a static module,
normalizing only trailing spaces in the generated module (not the raw source).
The resulting reference SHA256 is
843558309c86d6f143730c25e9e1a0019913f60c67230fe177616d35d6a5b4bd.
No arbitrary runtime source evaluation.

The actual reference uses ts-pattern 5.9.2 from the pinned Wode lock,
not a simplified matcher. Optional reference-only dependency:
https://registry.npmjs.org/ts-pattern/-/ts-pattern-5.9.2.tgz
with SHA512 SRI
sha512-qAf+7M7Jjk7uebZeIo9uEzyintfuRtgHdzM9dqxRKcMi2dt76Ec+FH2wW3bnU9TuGLkZIJLoLs7cCQnU7Tu8ig==.
After verifying and extracting the tarball, point TS_PATTERN_MODULE
at dist/index.cjs (SHA256
b26b1d689751f55c313e040c2478b00031506347ab6190e7af3e33b156536e6b).
The oracle checks this hash before loading it. The library is not
vendored into Wood or a runtime dependency. No install scripts needed.

    node tools/peg-wode-search-format/prepare-reference.mjs
    TS_PATTERN_MODULE=/path/to/verified/dist/index.cjs \
      PEGGY_MODULE=/path/to/peggy node tools/peg-wode-search-format/oracle.mjs
    tools/peg-wode-search-production/verify.sh /path/to/scratch

## Scope

quote_search_string(Text, FormatLimits) -> Text reproduces Wode's
UTF-16 quote spelling, including lowercase four-digit escapes for
controls and raw preservation of lone surrogates. UTF-8 conversion
remains explicit and strict.

format(Query, FormatLimits) -> Text implements admitted Wode spelling,
including standalone/operand keyword and bare-string parse probes,
range bounds, mentions, syntactic dates, comments, precedence and
operator adjacency. It always performs a final bounded
parse_search_units and compares the exact typed syntax (number bits,
range form, UTF-16 units, flag presence normalized as syntax, ordered
nodes). Wode itself sometimes introduces a group or quotes an
unexact operator word; this initial strict API explicitly rejects
the changed syntax instead of claiming semantic equivalence.

Finite binary64 spelling uses Number.spelling: the pinned Blood
nearest-shortest digits with ECMAScript notation layout and signed
zero. The separate 4566-bit reference probe (see
tools/peg-wode-number-format) verifies exact output and all parse-back
bits. No approximate rounding or silent text conversion. The original
UnsupportedNumber error variant is retained for API compatibility
but finite Number values no longer use it.

Limits bound output, traversal and the total conservative parser
probe allowance. Parser resource failure is not swallowed as a
negative keyword/bare-string probe. No Wode JS RangeError fallback,
formatter semantic-equivalence mode, optimizer, or evaluator lowering.

Independent reference matrix: 168 typed input ASTs, 154 admitted
exact Wode spellings, no unsupported finite numbers, 11 Wode
refusals, 3 Wode-output syntax changes refused by the strict API;
10 independent quote cases (including all ASCII units and lone
surrogates). Includes all 10 original Wode formatSearch
parse/format roundtrip examples, 12 representable original
constructed/context checks and 75 original parse goldens.
Impossible Wode cast-only invalid shapes are already excluded by
Wood's typed AST/constructors rather than accepted as invalid values.

Actual integrated pinned Blood 0.0.30 scope: check/lint clean, Search Native 16/16, external typed consumer Native 4/4, optimized Native exit 0, freestanding WASM export 1 with zero imports. The public Number.spelling consumer independently verifies all 4566 expected strings, with Native 1/1 and freestanding WASM mismatch count 0.
