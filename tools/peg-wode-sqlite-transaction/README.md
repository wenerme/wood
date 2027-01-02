# SQLite transaction statement closure

Reference: Wode `52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d`, Peggy 5.1.1. `origin.json` records exact rule spans and helper hashes. The synthetic start chooses the five original statement alternatives; no statement bodies are rewritten. This is not a general SQL parser, transaction executor, connection, or migration facility. It intentionally excludes script-level trivia/semicolon handling.

The five typed variants preserve optional transaction presence, named transaction, mode, optional rollback savepoint and original identifier quote. Offsets are UTF-16 code units, matching Wode. Formatter canonicalizes END to COMMIT and renders SAVEPOINT explicitly. UTF-16 output can preserve lone surrogates; UTF-8 output refuses malformed input. Identifier actions project source spelling rather than duplicating lexical decoding; the facade reuses the existing ObjectIdentifier parser, and the recognition predicate uses the shared pure Wode bare-name helper. The transaction actions never inspect decoded name contents, so this projection does not change recognition.

Independent oracle runs only audited pinned pure grammar/helper code. It checks the selected exact rule closure, all 15 action/predicate bodies and 800 expected outcomes, 440 accepted and canonically reparsed. It builds an independent typed AST signature and exact UTF-16 formatted expectations. Reproduce:

```sh
node tools/peg-wode-sqlite-transaction/oracle.mjs .wood/reference/wode node_modules/peggy --check
tools/peg-wode-sqlite-transaction/generate.sh target/woody /tmp/transaction-generated.blood
cmp pkg/lang/sqlite/transaction/generated.blood /tmp/transaction-generated.blood
```
