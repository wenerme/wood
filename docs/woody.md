# Woody developer toolchain

Woody is the developer CLI for Wood. It composes reusable Blood libraries
for inspection, verification, language tools and trusted local development.

| Component | Responsibility |
|---|---|
| blood | Official compiler and language toolchain |
| Wood | Repository, ecosystem and reusable `wood.*` libraries |
| woody | Developer inspection, verification, generation and language tools |
| woctl | Product CLI and service invocation |
| just | Repository bootstrap and engineering tasks |

## Getting started

Bootstrap does not require Woody.

```sh
just bootstrap
just fetch
just build-woody
./target/woody --help
./target/woody --version
just woody retry-delay 3
```

Below, `woody` means `./target/woody` or a binary on PATH.
`just woody ...` runs the application through the pinned compiler;
`just run ...` is its task-runner synonym, not another executable.
Woody is in `apps/woody` / `wood.app.woody`, with reusable CLI
infrastructure under `wood.cli`. Use group-specific `--help` for flags.

## Command groups

| Command | Use |
|---|---|
| `peg ast/check/fmt/generate` | Inspect, check, format and generate grammar source |
| `peg bundle check/generate` | Check or generate an explicitly ordered set of grammar files |
| `lang miniquery parse/fmt/eval` | Inspect, format and evaluate MiniQuery |
| `lang search parse/fmt/normalize` | Inspect, format and normalize Search syntax |
| `query doc eval/filter` | Evaluate Document Query or stream JSONL matches |
| `workspace list/inspect/affected` | Inspect native package metadata and changed-package impact |
| `verify plan` | Select relevant WASM targets without running checks |
| `run` | Execute a trusted local Blood script with explicit pure local dependencies |
| `retry-delay`, `api-info`, `protocol-roundtrip`, `protocol-smoke` | Offline utility and protocol checks |

JSON commands keep stdout machine-readable. Help, formatted source,
generated code and utility output are text; no universal JSON envelope
is imposed.

## Grammar inspection and generation

```sh
woody peg ast grammar.peggy
woody peg ast - < grammar.peggy
woody peg check grammar.peggy
woody peg check --syntax-only grammar.peggy
woody peg fmt grammar.peggy
woody peg generate grammar.peggy --target blood > generated.blood
woody peg generate grammar.peggy --capture --namespace-name wood.generated.parser --start-rule start
woody peg bundle check rules.peggy grammar.peggy
woody peg bundle generate rules.peggy grammar.peggy --capture --start-rule start
```

Grammar input is strict UTF-8, limited to 1 MiB (aggregate for a bundle).
Single-file commands accept `-` for stdin. Bundles load 1–32 explicit
regular files in order, not stdin or imported modules. `ast` emits the
Wood-native `wood.peg.ast/1` syntax arena, preserving source identity,
UTF-8 byte spans, UTF-16 literal data and opaque host-code text.
`check` defaults to local semantic validation; `--syntax-only` parses
without those checks. Structured `wood.peg.diagnostic/1` findings use
stderr. Warnings may accompany success; errors return exit 2. Format
writes to stdout without editing the input or evaluating embedded code.

Generate supports Blood output, action-free recognition or typed captures.
Repeat `--start-rule` in default-start order. The generated source is
not automatically compiled or run. Embedded semantic behavior needs
explicitly reviewed trusted Blood hook bindings:

```sh
woody peg generate grammar.peggy --target blood --capture --bindings bindings.json
woody peg generate grammar.peggy --capture --bindings scoped.json --private
```

Version 1 binds exact opaque code bodies and byte spans to trusted hook
names; version 2 adds ordered lexical scopes; versions 3 and 4 add scoped
exact counts and checked predicates respectively. `--private` requires
capture and scoped bindings (versions 2–4); `--static-starts` requires
the private version-2 form. The emitted source is compiled with separately
written hooks. Parsing/generation never executes hooks or arbitrary
JavaScript. Bundles currently generate action-free recognizers/captures;
imports and JavaScript generation remain unsupported. See
[Grammar First](grammar-first.md) and the [semantic](../tools/peg-semantic/README.md),
[scoped](../tools/peg-scoped/README.md), [exact-count](../tools/peg-exact-count/README.md)
and [checked-predicate](../tools/peg-checked-text/README.md) examples.

## MiniQuery and Search

```sh
woody lang miniquery parse "CASE WHEN a > 0 THEN a*2 ELSE 0 END"
woody lang miniquery fmt --frontend generated "1+2*3"
printf '%s' '2+3*4' | woody lang miniquery fmt --frontend generated --stdin
echo '{"a":4}' | woody lang miniquery eval --frontend generated --mode scalar --query "CASE WHEN a > 0 THEN a*2 ELSE 0 END" --input -
woody lang search parse 'hello n:-0'
woody lang search fmt ' owner:=@me n:1e21 '
woody lang search normalize 'NOT n:>1 /* hi */'
printf 'a\nb' | woody lang search parse --stdin
```

MiniQuery parse always uses the generated typed AST; fmt/eval default
to the smaller legacy frontend for compatibility. Choose
`--frontend generated` for broader native syntax and scalar evaluation.
Parse and fmt each accept one positional query or `--stdin`, strict
UTF-8 bounded to 1 MiB; the legacy parser retains its own smaller
limit. Generated fmt preserves literal NUL/line-break bytes when read
from stdin. No silent fallback occurs. See [MiniQuery](miniquery.md) for flags,
output formats, reusable APIs and compatibility boundaries.

Search is a separate language, not a MiniQuery evaluator. Its commands
accept exactly one positional UTF-8 query or `--stdin`, limited to
1 MiB; use `--` before dash-prefixed input. Parse and normalize emit
`wood.search.ast/1` JSON, preserving UTF-16 when captured text is not
strict UTF-8 and exact finite binary64 bits. Normalize applies
comparison/direct-NOT normalization, not the full library optimizer.
Format emits strict UTF-8 plus LF and refuses lossy output. There is
no evaluator, provider matching or full optimizer CLI command.
Failures use `wood.search.diagnostic/1` stderr JSON and exit 2.

## Structured query evaluation and streaming

```sh
printf '%s\n' '{"age":{"$gte":18}}' > query.json
echo '{"age":20}' | woody query doc eval --query query.json --input -
woody query doc filter --query query.json --input - < records.jsonl
```

Document Query lowers structured JSON directly to a compiled predicate.
A normal nonmatch succeeds with, for example,
`{"matches":false,"truth":"unknown"}`. Only true matches. Eval reads
one query and one record, each bounded to 1 MiB; at most one uses stdin.

Filter compiles the query before reading stdin, reads JSONL in bounded
chunks and emits matching original record bytes before EOF (preserving
an original CR before LF; a final record without LF receives one).
The query must be a local file and `--input -` is the only stream
input mode. Each record is bounded to 1 MiB. Malformed or blank
records fail, and earlier output is not rolled back. Record failures
use line-aware `wood.query.jsonl.diagnostic/1`; ordinary failures
return 2 and cancelled/broken output pipes return 130. The portable
`wood.query.jsonl` library separates framing from the sink effect.
See [query contracts](query.md).

## Workspace inspection and verification

```sh
woody workspace list --workspace .
woody workspace inspect --workspace . wood.api.openai
woody workspace affected --path pkg/api/openai/chat/request.blood --path pkg/api/anthropic/messages/request.blood
woody verify plan --path pkg/api/openai/chat/request.blood
just wasm-plan
just wasm-test --artifact jsonschema
just ci
```

List/inspect emit the pinned Blood compiler's native JSON metadata,
not a reimplementation of manifest parsing or package access control.
Affected emits versioned JSON with `mode`, `direct`, `affected`
and `global_paths`: the nearest nested package owns a path, and
reverse runtime/test dependency closure includes all transitive
consumers in native graph order.

Supply the **complete** list of changed repository-relative paths,
both sides of a rename and the original path of a deletion. No Git
invocation, implicit diff base or filesystem-existence check infers
missing inputs. Empty selections, absolute paths, dot components
and ambiguous separators fail. Package manifest or unowned path
changes (including lock/workspace, CI and repository-wide scripts
or fixtures) widen selection to every member.

Verify plan adds an advisory WASM selection based on the live bounded
`scripts/wasm-targets.txt` registry, exact example package names and
registry order. Global changes or unmapped entrypoints select all
targets. Inspect `wasm_scope`, `wasm_reason`, `registry_count`,
`wasm_targets` and `unresolved_artifacts`; `host_only: true` means
separate browser host verification. Malformed metadata fails rather
than producing a partial plan. Both commands accept `--workspace`
and `--blood`.

The plan reports `native_scope: "all"` and `default_ci: "just ci"`.
It never builds or runs targets. For local iteration use
`just wasm-plan --group NAME` or `just wasm-test --artifact NAME`.
The registry interpreter remains authoritative for actual flags,
exports and assertions. **Full native, generation, reference,
package-boundary, WASM and browser CI gates remain required.**

## Trusted local scripts

```sh
woody run --dep wood.peg script.blood -- arg
woody run --dep wood.api.openai --dep wood.api.anthropic --dep wood.lang.miniquery --dep wood.query.doc script.blood -- arg
```

The script declares `namespace wood.script` and `pub fn main()`.
Repeat `--dep` for explicit pure public local libraries under `pkg/`.
Compiler metadata resolves runtime/test closures (Blood 0.0.30 needs
test members even for normal builds). Woody preserves manifests,
excludes separately owned nested roots unless selected and refuses
external, internal/app/example, host-capability, FFI and executable
dependencies. Placement of a transitive dependency does not grant
direct access. The generated app grants only Stdio and Env.

Compiler selection: `--blood`, `BLOOD_BIN`, bootstrapped local
0.0.30, then PATH; the version is checked. Cache selection:
`--cache-dir`, `BLOOD_CACHE_DIR`, then
`$XDG_CACHE_HOME/wood/woody-script` or `$HOME/.cache/wood/woody-script`.
The cache must be outside the checkout. A temporary workspace outside
the checkout (system `/tmp` on Linux/macOS) has isolated HOME, TMPDIR
and store. Metadata is checked again after staging, the staged lock
resolves offline, and the script inherits stdin/stdout/stderr with
its exit status returned. Only a small compiler environment allowlist
is inherited; the original source and lock are not edited.

Use only **trusted local scripts**. Bounded source copying and metadata
checks are practical guards, not an OS security sandbox or transactional
source snapshot. Do not use as arbitrary remote execution.

## Offline protocol utilities

```sh
woody retry-delay 3
woody api-info openai-responses
woody protocol-roundtrip chat-request < request.json
woody protocol-smoke
```

Roundtrip explicitly selects `chat-request`, `chat-response`,
`chat-chunk`, `responses-request`, `responses-response`,
`responses-event` or `openai-error`. It reads bounded UTF-8 JSON
via existing native wire codecs, not a provider transport or general
DTO completeness check. No live request is made.
See [protocols](protocols.md) and [development](development.md).

### Compile a generated parser outside Wood

The [standalone assignment-language workflow](../tools/peg-standalone/README.md)
generates a parser from a trusted action-free grammar into a fresh external
Blood workspace, then compiles an independent application importing that
generated package. The parser has no runtime dependency on `wood.peg` or
Woody; the application depends only on the generated parser. Its actual
stdin input produces typed, ordered assignment JSON or distinct syntax and
resource diagnostics.

Run `just peg-standalone-check /tmp/wood-assignment-demo` after creating that
external directory, optionally with `--reference` for the pinned Peggy
differential oracle. The retained workspace includes the generated source,
native dependency graph, lock, binary and verification records. No Node.js
or Peggy installation is required for the ordinary generation/build/run path.
