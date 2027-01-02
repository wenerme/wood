# Exact Wode SQLite single-quoted string_value

Additive typed lexical API `wood.lang.sqlite.lex.StringValue`,
`parse_string_value` and `parse_string_value_units` returns decoded text for
exactly one Wode `string_value`. It is not the AST-building `StringLiteral`
wrapper, SQL lexer, identifier interpretation, parser or engine. The source
rule requires single quotes, escapes only by doubling a quote, admits raw
backslashes and newlines, excludes NUL and does not concatenate adjacent
strings. Recognition mismatch returns None and resource/hook failures are
explicit errors. Decoded UTF-16 units preserve lone surrogates; strict UTF-8
conversion refuses them instead of replacement.

The exact original rule at UTF-16 offsets [2072,2178) is from pinned Wode
`52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, SQLite tokens blob
`6bc3ed3290bbe45a143b567d7ec05102627aa5e1`. Its single executable action
` return body.replaceAll("''", "'"); ` at closure byte [67,105) is kept
unchanged, with ordered capture label `body`. No other Wode executable
code is included or evaluated. The oracle structurally parses the pinned
source, validates all selected node kinds and this exact reviewed action,
then uses Peggy 5.1.1 to execute **only that** action in the exact closure.
The Wood scoped-private generator binds it to a separate native typed hook
that collapses paired quotes in captured UTF-16 units; any invariant
mismatch refuses explicitly. No silent disabling or replacement of
executable grammar semantics.

822 distinct input cases, 266 accepted and 556 rejected, include every ASCII
unit, doubled/non-paired quotes, raw backslashes, NUL, CRLF, astral and lone
surrogate units, deterministic malformed and valid mixtures. Accepted expected
values are the actual Peggy-decoded UTF-16 units. SHA-256: closure
`1af65b1be64c9c701cf4c89a89afbff5a6a3581c9fca8a961bcacc4feb8f9235`, JSON
`d8060c9b62a755ac79d27feafb5b1118b4f2955e6bf601eb1f6c44ebd0e01a9d`, Blood
`7f5afa6e94801e484c2d4aafa5b24f694c48e47edbf7af2b4ddcccbe85facc70`.

```sh
node tools/peg-wode-sqlite-string/oracle.mjs /path/to/pinned/wode /path/to/peggy --check
tools/peg-wode-sqlite-string/generate.sh /path/to/woody
```

Actual existing Woody scoped-private generator admitted the unchanged rule
and its exact binding manifest; two generations byte-identical, 11,603 bytes
SHA `d7480dca3cc74987a9d6226783a41ddc96996839afa03aecce04ae2c23693ea9`.
No runtime PEG dependency or host capability. Typed facade/hook and importing
example are source-only pending actual Blood compiler, Native and freestanding
WASM checks. Uses the existing SQLite lexical package manifest and only adds
an explicitly declared smoke export to its independent example.
