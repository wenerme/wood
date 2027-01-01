---
name: grammar-first
description: Build and verify Peggy-compatible grammar, language, and query infrastructure in Wood.
---
# Grammar First

Use [grammar architecture](../../../docs/grammar-first.md) and ADR 0013.
1. Inspect pinned Peggy 5.1.1 syntax, actual parser and tests plus Wode grammar fixtures; identify immutable source revisions and licenses. Do not infer compatibility from toy grammars.
2. Review actual Blood compiler and standard library; use typed recursive representations or arenas only when justified by compiler evidence. Keep source spans and diagnostics explicit; distinguish UTF-8 byte offsets from JavaScript UTF-16.
3. Preserve native action, initializer, predicate and dynamic-bound text. Grammar parsing, validation and formatting never execute embedded host code. Unsupported semantics fail explicitly when execution or generation needs them.
4. Separate grammar AST, parser, checker, formatter, generator, generated-parser runtime and language data/evaluation. Do not require code generation in ordinary runtime consumers. Keep dialect-native ASTs independent and lower only semantically equivalent forms to query expressions.
5. Compare fixtures against the pinned Peggy grammar parser and trusted action-free generated parser behavior; independently test parsing, AST, validation, formatting, execution, target support, Unicode and resource limits.
6. Reuse CLI parsing/I/O and expose implemented development commands in Woody only. Use check/lint/native tests and actual freestanding WASM smoke; do not claim browser/E2E or complete grammar compatibility without evidence.
