# Streaming JSONL predicate filtering

`wood.query.jsonl` is a portable reader over an already compiled
`wood.query.eval.Predicate`. Use the native Document Query compiler
(`wood.query.doc.compile`) or another compatible typed expression frontend
to produce that predicate once. It does not interpret or execute script
actions; the Document Query evaluator remains authoritative.

A caller constructs `Filter.new(predicate, max_line_bytes)`, explicitly
provides `RecordSink`, feeds ordered input byte fragments to `push`,
and calls `finish` exactly once at EOF. Only true matches reach the sink.
Input and matching output retain exact JSON source bytes (numeric lexemes,
UTF-8, whitespace and optional CR before LF). A final record without LF
receives one LF in the output. Invalid UTF-8, malformed or ambiguous JSON,
blank lines, evaluation errors and a record exceeding the explicit limit
close the filter. The upper line limit is 1 MiB, excluding LF. The sink is
a synchronous backpressure boundary; existing output is never replayed or
rolled back, and errors carry only fixed categories and line numbers.

Native developer command:

```sh
woody query doc filter --query query.json --input - < records.jsonl
```

The query file is loaded once via the existing bounded regular-file
admission before reading stdin. The current adapter intentionally accepts
stream input only via stdin; shell redirection can supply a file.
Query and streaming records cannot share stdin. Errors go to stderr as
fixed structured diagnostics, matching JSON lines go to stdout before EOF.
No generic programmable query execution or filesystem traversal is introduced.

Offline verification:

```sh
blood --frozen test pkg/query/jsonl --engine native --offline
python scripts/check-query-jsonl.py target/woody
```

The CLI script requires a built Woody executable and tests actual pre-EOF
output, fragmented UTF-8, exact source bytes, malformed lines, line limits
and rejection of invalid queries before consuming stdin.
