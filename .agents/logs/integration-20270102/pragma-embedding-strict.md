# Integration verification — 2027-01-02

Base 6f11a669d2499cfb228b128532c820e6b066709e. Exact tested source
candidate a82949f120c38b494dd3a141b6087c55578353f7, tree
1a7215c76e5f7a5a98fba1145df1947da70eefb6. Pinned Blood 0.0.30.

- Frozen dependency resolution (five verified dependencies), full check
  and lint (zero findings). Uncached Native 1609/1609 passed,
  zero failed/skipped/refused.
- Node 26.15.1 and Bun 1.5.0: 28/28 independent reference tests each;
  TypeScript reference check passed.
- SQLite write-PRAGMA subset: exact 24-rule/18-binding Wode closure,
  independently checked Peggy oracle 786 (485 accepted, 290 syntax
  mismatches, 11 invalid numeric semantic cases), deterministic Woody
  generated source matches, previous transaction regeneration unchanged.
  Scoped Native 29/29, independent Native executable exit 0; freestanding
  PRAGMA and shared-formatter transaction consumer both executed on
  Wasmtime 52.0.1 and Node 26, result 1, zero imports. Not SQL execution.
- Google EmbedContent typed unary and explicit versioned batch operation:
  existing DTOs, pinned official SDK mock single/batch requests, native
  shape and errors; scoped Native 27/27. No live provider requests.
- Official JSON Schema const corpus: all 55 newly exercised vectors agree
  with independent pinned Ajv 8.21.0 and Python oracle; Native coverage.
- OpenAI optional strict object-shape authoring check: four independent
  importing Native tests passed; precise diagnostics, bounded traversal,
  no mutation or full provider compatibility claim.

Prior main 1516d22 CI run 53293935182: Linux and macOS and develop release
job succeeded. Actual release tag and all four asset bytes, REST digests
and SHA256SUMS verified by independent public download:
https://github.com/wenerme/wood/releases/tag/develop-1516d22571c92f9f506763ff531b818048a49187
Latest prior main 6f11a66 Linux run 53295335031 succeeded; macOS ongoing
at this verification boundary. Hosted CI for the new candidate remains separate.
