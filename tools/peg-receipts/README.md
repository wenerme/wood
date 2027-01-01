# Inspect and compare PEG benchmark receipts

A development-only, Python standard-library tool for **already recorded**
benchmark receipts. It never runs a parser, evaluates a grammar, compiles
Blood, accesses a network, or changes the source data. It complements Woody
(the native PEG development commands) and the existing benchmark producers;
it is not a replacement for reference-driven parity tests.

```sh
# Inspect exact existing Wode rule-family receipt (including actual fixture pins).
python tools/peg-receipts/compare.py \
  tools/peg-wode-bench/wode-string-linux-x86_64.json \
  --corpus tools/peg-wode-bench/string-corpus.json \
  --grammar tools/peg-wode-string/capture.peggy \
  --bindings tools/peg-wode-string/bindings.json

# Compare two measurements of exactly the same pinned benchmark.
python tools/peg-receipts/compare.py before.json --compare repeat.json \
  --corpus tools/peg-broader-bench/class-corpus.json

# Test against the repository's actual pinned receipts and negative mutations.
python -m unittest discover -s tools/peg-receipts -v
```

Output is JSON, with one row per pass, engine and input group. Each row has the
seven measured ns/input samples, p50/min/max and nearest-rank p95 recomputed
from raw elapsed time and query counts. p95 with seven batch samples is the
maximum, not an individual query tail-latency distribution. There is no
aggregate ratio, regression threshold or overall engine ranking.

## Guarantees and limitations

- Explicit scope adapters for the six existing receipt formats: original
  recognition, recursive capture, broader class/delimited capture, Wode
  normalized rule-family capture, one-query WASM host, and workspace host
  experiment. Unknown formats fail closed.
- Actual corpus SHA256 is required; validate optional supplied grammar and
  bindings SHA256 too. Recompute tagged values' structural checksums, group
  counts and Wode length groups against the corpus. Check exact-preflight
  flags, recorded runtime/compiler/flags, sample counts, summary arithmetic,
  host byte counts and allocation balances where the receipt includes them.
- Separate Native, Peggy-in-Node, Peggy-in-Bun, guest-internal WASM kernels,
  fresh one-query host and reusable-workspace host. Do not compare kernel
  timing to end-to-end host timing.
- Strict comparison is for repeated measurements of the same provenance:
  scope, grammar/corpus/bindings, all recorded source/artifact hashes,
  compiler flags, versions, host metadata, workload groups, and the
  pass/engine/group inventory must match. A changed upstream source,
  different implementation artifact or changed runtime requires a new
  separately labeled baseline; use inspection to report each, rather than
  automatically declaring comparable speedups.
- The original recognition and workspace receipts are inspected, but cannot
  enter strict comparison: they lack an explicit exact-preflight marker.
  The old recognition receipt also lacks artifact digests. Do not
  retroactively rewrite historic receipts to manufacture attestations.
- These checks validate *recorded* metadata and arithmetic, not cryptographic
  authenticity of the measurements or proof of parser semantics. Actual
  independent reference preflights remain the source of parity evidence.
  Hashes of grammar/bindings are checked against files only when supplied;
  other recorded source/artifact digests are compared as declared identity.
- Shared-host contention, process scheduling, JIT and allocation variability
  can alter rankings even within matching metadata. Rejected JavaScript
  exceptions and native None differ. No universal ratio is implied.

Return status 2 indicates malformed, unsupported or incomparable data; status
0 indicates successful inspection or strict identity comparison. Historical
receipts remain unchanged.
