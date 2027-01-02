# Woody ordered grammar bundle commands

The verified portable GrammarBundle is now exposed through the existing
Woody derived CLI command tree. Single-source PEG commands and their
options/stdin behavior remain unchanged.

    woody peg bundle check entry.peggy query.peggy expressions.peggy tokens.peggy
    woody peg bundle generate --target blood --capture --namespace-name wood.generated.sql --start-rule Main entry.peggy rules.peggy

Bundle paths are explicit positional arguments, in the supplied compiler
order. There is no directory discovery, implicit wildcard expansion,
module loading or file access beyond the listed paths. The native adapter
accepts 1–32 unique path identities, each explicitly read as a bounded
regular file without following its final symlink. The total limit is
1 MiB including synthetic inter-source separators. UTF-8 must be valid.
A bundle deliberately does not accept stdin; the existing single-source
`woody peg check -`, `fmt -`, `ast -` and `generate -` remain available.
The source name is the supplied path, not an inferred canonical identity.

`bundle check` uses the existing structural checker across all ordered
sources and prints a JSON success summary with source/rule/expression
counts. Semantic errors go to stderr as structured diagnostics; stdout
remains empty on failure. Original source UTF-8 span and line/UTF-16
column are reported with explicit related source and span for cross-file
diagnostics. Aggregate analysis spans are identified as `<bundle>` with
`bundle_span`, not a guessed source file. Bundle imports are explicitly
unsupported by the library; opaque host initializers/actions may be
checked structurally without execution.

`bundle generate` supports the same Blood target, capture option,
namespace and allowed-start ordering as single-source generation, but
only the verified action-free bundle subset. Host initializers, actions,
predicates and unsupported grammar features produce a source-local
diagnostic. Binding manifests and private scoped generation remain
single-source commands; there is no silent conversion or execution.
The CLI writes generated source only, not a compiled executable.

## Verification plan

Native MemFs tests cover ordered link success, original single-file
behavior, duplicate and undefined source spans, cross-file recursion,
syntax/import refusal, duplicate paths, nofollow symlink handling,
stdin refusal, action-free exact source generation, host initializer/
action refusal and unsupported target before file access.

An independent optional CLI gate calls the pinned structural Peggy
bundle reference (grammar description and static check passes only):

    node scripts/check-peg-bundle-cli-reference.mjs target/woody /path/to/wode /path/to/peggy

It checks the four actual Wode PostgreSQL/SQLite Makefile profiles via
explicit CLI file paths; exact source/rule/node counts and zero errors;
cross-source duplicate/undefined locations from Peggy; recursion and
nullable repetition diagnostic kinds. It generates the existing
independently verified 29-case action-free three-source fixture through
Woody and requires byte identity with the tracked standalone generated
parser. Eight negative CLI controls verify explicit refusal and source
identity; temporary files are isolated and removed. No Wode action
or grammar import is executed by the gate.

## Verified result

At Wood baseline `538f54b` and pinned Blood 0.0.30, scoped check and
lint passed with zero findings. Native suites passed 29 Woody tests,
87 PEG tests, and one independent generated fixture test (117 total).
The actual Woody release executable passed the pinned Peggy reference
CLI gate against all four actual Wode profiles: PostgreSQL full/query
408/161 rules, SQLite full/query 310/144 rules, exact source and
expression counts and no structural errors. All four cross-file
diagnostic controls and eight negative CLI controls passed. The
ordered three-source CLI generated output matches the tracked
standalone generated parser byte-for-byte. No host code or grammar
imports were executed.


The existing freestanding standalone bundle fixture was independently
rebuilt: its WASM artifact SHA matched the prior verified artifact,
zero imports and Wasmtime invocation returned 1. See
[actual CLI reference output](receipts/cli-reference.json) and
[verification receipt](receipts/verified.json).
