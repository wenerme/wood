# Exact Wode SQLite ObjectIdentifier, QualifiedName and ColumnPath

Extend the same private generated Identifier program, maintaining its
original default start and public `parse` / `parse_units`, with three
additional exact starts. `wood.lang.sqlite.lex.identifier.parse_object`
admits one ObjectIdentifier; `parse_qualified` admits one or two parts;
`parse_column` admits a lone Identifier or two/three ObjectIdentifier parts.
All have UTF-16 input counterparts. Existing `Token` adds `Quote.Single`
for the original single-quoted ObjectIdentifier extension; `NamePath.parts`
retains ordered typed decoded names and individual quote modes. Quoted
names retain dots inside names, only unquoted delimiter syntax splits
parts. A lone single-quoted name is valid ObjectIdentifier and QualifiedName
but not ColumnPath. No SQL resolution, alias disambiguation, schema lookup,
parser completeness or execution is asserted.

Exact original 12-rule Wode closure in revision
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, SQLite token source blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1`; eleven reviewed body sites
including the original Identifier actions/predicate, original `string_value`
action and four path/object actions, exact byte spans and ordered labels.
The original bounded-delimited `ObjectIdentifier|1..2, _ '.' _|` is kept;
no syntax rewrite or executable semantics stripped. Native hooks retain
all name/quote values and ordered parts, reuse the original identifier
semantic hooks and factor the paired quote decoder across double/backtick
and single-quoted object names. Existing original pure bare-name helper
from pinned `syntax.ts` is the only reference initializer; its verified
57-keyword inventory remains unchanged. No arbitrary source execution.

1,175 distinct inputs × three new starts = 3,525 independent actual Peggy
outcomes; accepted20 ObjectIdentifiers,521 QualifiedNames,659 ColumnPaths.
Cross-products of names and delimiters, trivia/control boundaries, reserved
keywords, quotes/escaping, UTF-16 lone units, and 1/2/3/4-part controls. The
original 1,272-case Identifier oracle remains byte-identical. SHA-256
closure `40b2effa2f0df51c8bc7adf2178728f08b8b9cd651405108bea7e7037a7ea2fd`,
helper `86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57`,
JSON `118a96ca396ef0a0dacc7cbd7435ba27546ac74f1d07173052bc91df49e22c00`,
Blood `1343ccb4193682ab1e6644cd13638e5a4265568c431fc24614d54ff32a8d761e`.

```sh
node tools/peg-wode-sqlite-name-path/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
node tools/peg-wode-sqlite-identifier/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-name-path/generate.sh /path/to/woody
```

Actual existing Woody scoped-private generator admitted the exact unchanged
four-start grammar, two generated outputs byte-identical90,979 bytes SHA-256
`62a7f7f230cc2e902abf0885d3be20432a0b9c6b5e58e7293fbab62b898a3ad0`.
Existing Identifier generator entry point delegates to this canonical
four-start generation. The previous snapshot/receipt is historical;
original oracle/fixtures and default start remain independent. No new
runtime dependency or capability. Source-only pending pinned compiler,
Native regression and independent freestanding WASM checks.
