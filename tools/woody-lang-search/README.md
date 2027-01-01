# Woody Search developer commands

Candidate developer-only dogfood for the public wood.lang.search
package, not woctl and not an evaluator or provider route.

    woody lang search parse 'owner:@me n:-0'
    woody lang search fmt ' owner:=@me n:1e21 '
    woody lang search normalize 'NOT n:>1 /* hi */'
    printf 'a\nb' | woody lang search parse --stdin
    woody lang search parse -- '-tag:archived'

Give exactly one positional query or --stdin. Empty positional input
is an explicit empty query. Input is strict UTF-8 and capped at 1 MiB
before public Search UTF-16 limits are applied. No implicit file reads
or option guessing.

parse uses the public Wode-style parse_text wrapper and emits
wood.search.ast/1 JSON. normalize uses the bounded comparison/direct
NOT normalization slice and emits the same typed AST format; no
whole optimizer or implicit reformat. fmt invokes the strict typed
formatter and emits UTF-8 text plus LF. If the source contains an
escaped lone surrogate and formatting retains it in UTF-16, the
strict text output fails explicitly rather than replacing it.

The versioned CLI AST encoding is not a Wode wire compatibility
claim. Text is {"utf8":"..."} when strictly representable or
{"utf16":[code units]} otherwise, losslessly. Numbers include the
exact finite JSON numeric spelling and a decimal-string IEEE-754
bit pattern, preserving -0 and avoiding JS integer precision loss.
Comparison conditions/range forms are explicit; open bounds are
null, interval booleans explicit, dotted field/raw date/mention names
retained. Encoder limits: depth128, 8192 AST nodes, 1M text units,
4 MiB serialized JSON. Errors emit wood.search.diagnostic/1 to stderr,
exit 2 and no partial stdout.

Source-only candidate pending pinned compiler/native CLI validation.
