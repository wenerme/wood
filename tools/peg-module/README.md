# Explicit parser module contracts

GrammarBundle models Peggy's ordered source concatenation. It is not an import
loader: import declarations refer to a separately generated parser, not a
grammar file to concatenate. resolve_modules makes that distinction explicit.

Supply a parsed root Grammar and a bounded array of ModuleInput values (exact
decoded UTF-16 specifier, diagnostic source identity, grammar source, ordered
allowed start rule names). The default is the first configured start rule,
or the first source rule when no starts were configured. Each supplied parser
source is parsed and structurally checked. The returned ModulePlan maps
declarations and used references to source-relative module and rule indices.
Named, renamed, default, and wildcard-qualified references retain their
different meanings. Missing supplied modules (including side-effect imports),
used but not exported rules, duplicate identities and bad export lists fail
explicitly. Unused named imports do not create executable references.

No relative path normalization, filesystem access, JavaScript loading,
initialization, execution, recursive module resolution, cross-module
consumption analysis, generated parser linkage, or proof of executable module
compatibility is performed. Nested grammar imports in supplied modules are
rejected. Host blocks are opaque source. Host-language imports in Wode
SQLite and PromQL initializers are not grammar import declarations.
Root local symbol diagnostics are checked, not all root grammar semantics;
callers still need the structural checker and eventual backend admission.
This intermediate plan deliberately does not imply imported rules consume input,
or allow the generator to execute host code.

Pinned reference: Peggy 5.1.1 lib/compiler/passes/add-imported-rules.js,
lib/compiler/passes/generate-js.js (allowedStartRules and generated StartRules),
and compiler passes for duplicate imports, rules and undefined references.
Upstream generates parser-to-parser call stubs; a separate backend/linker would
be required for portable multi-module runtime execution.
