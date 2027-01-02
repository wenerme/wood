# Exact Wode SQLite Identifier lexical scope

**Current generator:** the original Identifier start now shares the canonical
four-start parser with [object/qualified/column names](../peg-wode-sqlite-name-path/README.md).
The existing generation entry point delegates to that canonical generator,
while the original oracle/fixtures/default start remain unchanged. The
source sizes and measurements below describe the historical one-start proof.

The typed facade `wood.lang.sqlite.lex.identifier.parse` / `parse_units`
returns `Token { quote, decoded name }`, with quote Bare, Double, Backtick
or Bracket. Preserves the exact UTF-16 name, including empty quoted names
and isolated surrogate units; strict UTF-8 conversion refuses malformed
units. Bare names respect the original reserved-word predicate, BOM rule,
ASCII case normalization only for lookup (not the returned name), and
original quote escaping. `ObjectIdentifier` single-quote extension, qualified
names, alias context, full SQL lexer/parser and SQL execution are not covered.

Exact Wode revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, SQLite
`tokens.peggy` blob `6bc3ed3290bbe45a143b567d7ec05102627aa5e1`: the four
reachable original rules are `Identifier`, `bare_name`, `ident_start`,
`ident_part`. Five action sites and one positive semantic predicate are
verified against their exact body, byte span and ordered label captures.
No executable semantics are stripped. The native scoped-private hooks
construct typed name/quote values and implement the reviewed predicate.
The grammar already checks the helper's lexical regex; the predicate also
rejects leading BOM and the exact 57 reserved ASCII keywords, with only
ASCII folding and maximum keyword length13. Unexpected predicate capture
returns false rather than admitting an input. No generic JS execution.

The upstream helper `syntax.ts` blob
`52a96d1461c8cc85a239ceed449334cb68c3721b` is checked before extracting the
exact reserved set and two pure helper functions. The independent Peggy
oracle inserts only that fixed audited pure helper slice, removing its
TypeScript annotations, as a reference initializer; the four rule strings
remain unchanged and all six audited body sites are executed only in the
reference. No general Wode code, imports, or unrelated initializer runs.
The Blood keyword match is generated deterministically from the actual set.

1,272 distinct inputs (822 accepted/450 rejected) with actual decoded names
and quote kinds: all57 reserved words, ASCII case variants and quoted forms,
ASCII characters and boundaries, escapes, lone and paired surrogates,
NUL/BOM/whitespace and deterministic mixed cases. SHA-256 closure
`0881f15a18b6ac07be4556a55be2f7180cf907b9161d5efd0f777ded736f087f`, helper
`86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57`, JSON
`93f1adf5d3d363aa4f7e0e98f032794dd6e81fc1938c062dabb0ecc5f039ebcd`, Blood
`cd09b98097d0bee9a58f6e9c1dfb90eadc574d702c8ce1dbc1aca498c7e8779c`,
reserved list `7c429e1e12510abfbe7da2f7523bcc4dbd4279b65968298d1d7ced12fc29c876`.

```sh
node tools/peg-wode-sqlite-identifier/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-identifier/generate.sh /path/to/woody
```

Actual existing Woody scoped-private generator admitted the unchanged
four-rule closure, two generations byte-identical40,041 bytes SHA-256
`c9470228d7b34f191b7a56cc9b098331ef89c26fcfe02e59eaa4a86d9037744f`.
The generated child namespace prevents collisions with private string
parser symbols in the same library. No runtime PEG dependency or new host
capability. Facade and separate importer verified below.


## Verified implementation receipt

Exact Wood main `296fab18f66f17d343f632fc244b5da45162d9d3` plus this
isolated overlay, pinned Blood 0.0.30: library and independent importer both
checked/linted with zero findings. Native SQLite lexical tests 9/9,
including all 1,272 independent Identifier outcomes and existing parameter,
trivia and string-value regressions; independent importer 1/1. `blood pkg
lock` verified five external dependencies and left the original lock byte
identical.

Freestanding release `wasm32-unknown-unknown` build of export
`wood.examples.sqlite_identifier.wood_sqlite_identifier_smoke` produced
43,269 bytes, SHA-256
`d48375b6d1c17e5b46ce33e1033cf17a781ebb894060a90a2908c327d5d1f9c1`.
Actual Wasmtime and Node independently returned 1; the module has zero
imports. This is typed lexical identifier compatibility, not a SQL parser or
browser execution claim.
