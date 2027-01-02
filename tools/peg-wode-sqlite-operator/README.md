# Exact SQLite operator starts and precedence metadata

Typed `wood.lang.sqlite.lex.operator` exposes exact full-input Wode
`binary_operator`, `null_operator`, `pattern_operator`, `PrefixOperator`,
and disjoint original `E_AND`/`E_OR` via `parse_binary`, `parse_null`,
`parse_pattern`, `parse_prefix`, `parse_logical` (all UTF-16 input variants).
Canonical operator enums preserve distinctions `=` vs `==`, `<>` vs `!=`,
IS variants, compact/postfix null variants and the four pattern variants.
`Binary.precedence()` and `Prefix.precedence()` are derived from the exact
pinned Wode precedence table; prefix's original start offset is zero for
this full-input start. No arithmetic/boolean execution, expression stack,
regex matching or SQL parser claim. Binary start intentionally does not
accept AND/OR; they are separate original starts.

Pinned Wode revision `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`: exact
17-rule closure across SQLite tokens blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1`, expressions blob
`3026165a61314f3e4a93fb0741094ef7a1eec823`, query blob
`9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc`. All 13 fixed reviewed action
sites retain exact byte spans/bodies/labels. Trusted hooks return canonical
spelling; the prefix action's fixed kind/start/precedence is represented
through its typed value and verified independent precedence table. The
only reference initializer is the exact pure precedence table from
`syntax.ts` blob `52a96d1461c8cc85a239ceed449334cb68c3721b` (only TypeScript
annotations removed, checked SHA). No original expression initializer,
other arbitrary host code or SQL executes. Existing query corpus
`query/query.test.ts` blob `39630167f84ebf4621cff4b222fa5101f5129072`
is checked for actual reference cases exercising JSON operators, precedence,
NOT NULL/NOTNULL, IS NOT DISTINCT FROM, LIKE/ESCAPE. Those are evidence of
real usage, not claims of full-expression parsing.

1,266 distinct standalone inputs ×6 exact Peggy starts =7,596 independent
outcomes; accepted173 binary,13 null,12 pattern,6 prefix,3 AND,3 OR.
Cross-product whitespace/comments and keyword case boundaries, symbol
longest-order choices, malformed trailing Unicode/NUL, fixed operator
spelling and precedence. The generated native metadata is derived from the
same authoritative pinned table rather than guessed ranks. SHA-256 closure
`863cefcb4cac01f7eb595ea5bf8cd4e62f24b8c32b9f05866a016b83021a66ad`, helper
`5fe99f01f4b091295c8a33ae910854a25defb392b132b244bd57b01468fc079c`, JSON
`75d0146ba15d7687d217cbeb6a57772bd928051e7ba439094ae7b65d961cfed7`, Blood
`98b19cc7a2cb36df6aeb7e70e5ff39114b531f263176663115413fbbc3815293`,
metadata `99135f8f709e96f43fb1ec5d56bc3c59dc41e4a4297a41888e7da5c114d030b6`.

```sh
node tools/peg-wode-sqlite-operator/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-operator/generate.sh /path/to/woody
```

Actual Woody opt-in static private V2 generated the unchanged exact closure
twice, byte-identical111,962 bytes SHA-256
`c19ded2f1d113712d1f8a24b784afeaa661e66e8758ba0257fb5a8acdc4ba9dc`.
Each typed entry uses the fixed ordered static start and explicit bounded
recognition errors; no runtime PEG dependency or host capabilities. Native
facade/hook and independent consumer source-only pending pinned compiler,
Native and freestanding WASM verification.
