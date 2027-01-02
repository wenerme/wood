# Exact Wode PostgreSQL lexical operator facade

`wood.lang.postgres.lex.OperatorRule` and `OperatorValue` plus
`parse_operator` / `_units` / `_units_with` expose the six exact Wode lexical
starts op_token, other_operator, comparison_operator, sum_operator,
product_operator and power_operator. The three shared rule dependencies are
op_plain, op_plain_end and op_other. This is whole-input recognition and
lexical decoding, not a scanner, SQL expression parser, precedence or
server-side operator-resolution model. Rule selection is explicit, not a
unique classification. The raw spelling is retained; only the comparison
rule decodes `!=` to `<>`. The canonical payload is stored separately only
when it differs from the original lexeme. Shared Limits/Error preserves
resource/hook failures; no package dependencies or host capabilities added.

Exact pinned Wode grammar handles the PostgreSQL operator run, comment
openers `--`/`/*`, trailing `+`/`-`, non-SQL operator characters and the
original 63 UTF16-unit maximum. For example `!+-` is accepted by Other,
`*-` is not a complete token; `=>` is a Token but not Other. These are
lexical behavior of this actual Wode grammar, not a general database claim.

The independent source oracle verifies exact pinned Wode blob and source
locations, and official Peggy5.1.1 source hashes. The only executable host
material used by that independent reference is twelve fixed reviewed
operator actions/predicates and the two exact original initializer constant
declarations `comparisonOps` and `builtinOps` (source spans recorded). The
full upstream initializer is never evaluated. The native generator receives
only the original nine lexical rule descriptions, without a host initializer.
The constants are implemented as exact fixed typed native predicates. The
six predicates use verified checked V4 binding contracts: exact source body,
byte span, ordered capture label, typed `Option<bool>` and explicit cost label.
The comparison action normalizes only `!=`; hooks refuse malformed shape.
No opaque host code is emitted or executed by native Wood.

3756 independent cases (626 distinct inputs × six starts), 1027 accepted,
2729 rejected. Includes all pairs of operator chars, deterministic mixed
longer runs, comment openers, signs, 62/63/64 boundaries and non-ASCII/invalid
inputs. Compact matrix stores input once per row, six acceptance booleans,
and a comparison alias marker; the oracle independently asserts the decoded
result equals exact input for each accepted case except comparison != whose
actual expected capture is <>. No duplicate long input corpus across starts.

```
node tools/peg-wode-pg-operator/oracle.mjs WODE PEGGY --check
tools/peg-wode-pg-operator/generate.sh WOODY /tmp/pg-operator.blood
cmp /tmp/pg-operator.blood pkg/lang/postgres/lex/operator_generated.blood
```

Actual retained verified D2 Woody admits unchanged closure and regenerates
byte-identically. Scoped Blood 0.0.30 check, lint (zero findings) and 24/24 native tests
passed, including independent package consumers, malformed hook and
resource controls. All previous lexical reference oracles regenerated
byte-identically. The independent operator executable exits 0; its freestanding
WASM module (40,512 bytes, zero imports) runs in Wasmtime 52.0.1 and Node.
See receipts/verified.json for exact source and artifact hashes.

## Remaining PostgreSQL dependency roadmap

The lexical foundation now has independently verified public numeric,
integer, dollar-tag, trivia/continuation, bare/quoted/label and full string
literal slices. This candidate adds actual operator tokens. The next
meaningful gap is reserved-aware `identifier` (distinct from `label`), with
pinned `reserved`/`typeFunctionKeywords` sets, `target_alias` and the
`function_name`/qualified-name scope-specific keyword rules. After those
lexical distinctions, build the bounded qualified-name grammar and typed
AST contracts, then dialect-specific expression precedence, query clauses,
and statements. Existing Wode full PostgreSQL multi-file grammar has been
structurally checked, not generated or executed as a complete SQL parser;
its `at`, `span`, `binary` and other AST-building host actions need separately
audited typed native semantics, not automatic arbitrary-JS translation.
Avoid claiming full SQL coverage from these verified lexical subcontracts.
