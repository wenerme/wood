# C5 Woody and MiniQuery documentation consolidation

Source-only review of the ca9b4286 implementation and existing C1/C3/C4
receipts, not a new compiler or performance run. Checked actual command
derivations/dispatch in apps/woody/{main,peg,peg_bundle,query,query_jsonl,
search,workspace_impact,verification_plan,script_run}.blood and their
tests. Current public guides are docs/woody.md and docs/miniquery.md.

Corrections: Search exposes parse/fmt/normalize only, not its whole
library optimizer or an evaluator; bundle commands load explicitly
ordered files, not stdin/imports; semantic binding v3/v4 and private/
static-start restrictions are documented. MiniQuery fmt has a
positional query, eval takes --query and --input, both default to the
legacy frontend; parse always uses generated syntax. No fallback.
Verification plan remains advisory and full CI unchanged. Query JSONL
compile-before-stdin, exact admitted line bytes, LF on a final record,
per-record 1 MiB cap, failures and cancellation are documented.

Preserved historical evidence relocated from prior public MiniQuery
guide: legacy 89-query × 38-row corpus (3,382 original and 3,382
canonical outcomes), 13 rejection cases and six Wode-valid workflows
refused by the smaller evaluator. Earlier independent generated
Main/QueryExpr fixtures each exercised 283 inputs (242 accepted/41
rejected at the unit boundary), full53 alternate starts 175 rows.
The Value14/Values18/Expr43 and named-pluck closure milestones remain
under tools/peg-wode-miniquery-*; they are not current coverage limits.
Native formatter reference: 550 cases (543 exact, six nonfinite
refusals, one both-quote refusal), tools/miniquery-native-format.
Shared value: 180 source cases × two results and three raw UTF-16
controls, tools/miniquery-shared-value. CLI's actual integrated
283/240/41/2 and 180+180 receipt remains c1-combined.md; legacy fmt
109 accepted and 172 refused of 281 UTF-8 inputs is a formatter result,
not a syntax-only count.

Previous ownership A/B timings remain scoped under
tools/peg-wode-bench/main-profile: successful Native inputs 1.54–2.13x,
long accepted inputs 2.24–2.55x, reverse mixed batch slightly regressed.
Not general throughput, CLI launch latency or browser performance.
Raw/counterbalanced evidence remains in its existing receipts.

Search library evidence remained separate: 309 wrapper cases, 168
formatter AST cases and 10 quote cases, 4,566 finite bits vectors;
comparison normalization 371 reference and 17,808 original test-model
checks; bounded fixed-point optimizer 679 upstream AST cases (23
original examples). Existing tools/peg-wode-search-{format,normalize,optimize}
retain original reference receipts. No new CLI optimizer or evaluator
claim is made.
