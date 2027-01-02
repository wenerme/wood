# Typed SQLite scalar subset envelope (not PrimaryExpr)

`wood.lang.sqlite.lex.scalar.parse` / `parse_units` composes existing
verified lexical facades for number, blob, decoded string, parameter,
current date/time keyword, and a new exact E_NULL recognizer. Typed `Value`
keeps Wode literal kinds Number/Blob/String/Null separate from Parameter and
Keyword. No integer/float conversion, clock reading, parameter resolution,
SQL parsing/execution or host actions. Exact whole-input projection only;
no signs, `TRUE`/`FALSE` (Wode can treat these as identifiers), identifiers,
rows, calls, parentheses or subqueries. Optional common UTF-16 range matches
Wode `at()` for the selected scalar alternatives. Actual date keyword value
is its canonical uppercase identity, never evaluated. Preserve raw numeric/
blob/parameter spelling and decoded string UTF-16, including lone surrogates.

The six selected **exact original alternatives** of `PrimaryExpr` are
`BlobLiteral`, `NumberLiteral`, `Parameter`, `E_NULL` with the null action,
`CURRENT_DATE_TIME` with the keyword action, and `StringLiteral`, in original
relative order. For the independent reference only, `ScalarSubset` is a
synthetic wrapper of those exact alternative spans; this is intentionally a
reduced-start projection, not the full `PrimaryExpr` grammar or an upstream
rule named ScalarSubset. The exact 13 reachable rules are extracted from
pinned Wode `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, SQLite tokens blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1` and expressions blob
`3026165a61314f3e4a93fb0741094ef7a1eec823`. All eight exact fixed action
bodies are audited; only those and the exact pure numeric and `at()` helper
slices from already pinned syntax/query source run in Peggy reference.
No other initializer, imports or arbitrary source executes.

Production code does **not** generate a duplicate combined numeric/string/
blob parser. The selected lexical alternatives have disjoint first UTF-16
units; the envelope routes at most one existing parser, preserving its
resource/semantic refusal instead of falling back. The same input-unit ceiling
is checked even on unsupported prefixes. The only new generated program is
an exact action-free E_NULL+ident_part closure (source spans retained),
with existing recognition limits; no new semantic runtime or host dependency.
Lexical resource work bounds refer to the selected parser rather than claiming
identical budget accounting to a hypothetical complete combined PEG parser.

892 unique cases × three actual independent Peggy checks (reduced subset
with/without location, exact E_NULL) = 2,676 outcomes, including 194 accepted
(60 number,9 blob,57 string,60 parameter,3 null,5 keyword), 677 syntax
mismatch and21 numeric action-invalid. Deterministically sampled inputs from
existing four independently pinned lexical fixture files (hash-checked) plus
new cross-alternative, ASCII/UTF16-boundary, unsupported expression and
numeric-error controls. Exact projected reference closure SHA-256
`b8f80ea9075d7475193ae31b80fcd2ff0e6ae499c7aa35f454c2daa856cac1cd`, E_NULL
closure `cf91dc1208de59b345e0d90d35cee24e1cbae2af7e2721af16ee07fd73426a6a`,
JSON `62e57f71e1a21794f35a8a9eb80cb685fd39f78be52744dbe58ae99628abb647`,
Blood `3a7793f686c09e50b21d5722cee258fcdb3006dbf003463df822197bdb61f4e3`.

```sh
node tools/peg-wode-sqlite-scalar/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-scalar/generate.sh /path/to/woody
```

Actual Woody action-free generation admitted the exact two-rule E_NULL
closure; two outputs byte-identical3,877 bytes SHA-256
`8b896c994530b786dfb17f5e3743d51833ed61532f83a67f2f44cfedff360b57`.
The scalar envelope and independent importing example are verified below.


## Verified implementation receipt

Exact Wood `a658c18548da665755830c9d5937f479eac623b1`, tree
`0a8ca0d32a3ca6ee99bfcac9a4605b189932bbf7` plus this isolated overlay,
pinned Blood 0.0.30: library and independent importer check/lint zero
findings, Native lexical suite 23/23 including previous regressions and
all 892×2=1,784 projected global scalar/location outcomes; the independently
verified Peggy reference also checks the 892 exact E_NULL outcomes, totaling
2,676 oracle checks. Native importing example 1/1 and actual release
executable exit0. Only test/fixture lint/typo corrections, no runtime
semantics changes. Null generated source and JSON oracle byte-identical on
regeneration; Blood fixture updated only with explicit Copy annotation.
`blood pkg lock` verified five external dependencies, original lock unchanged.

Freestanding release `wasm32-unknown-unknown` export
`wood.examples.sqlite_scalar.wood_sqlite_scalar_smoke` produced 57,464 bytes,
SHA-256 `3e23c89116721d684bc40fe519b9a8ffd218c0ad61940817c528dfea7b94a800`.
Actual Wasmtime and Node independently execute return1, module has zero
imports. The only generated addition is the independent action-free null
recognizer; all other processing is typed composition of existing portable
lexical APIs. No SQL/clock/network execution or full parser claim.
