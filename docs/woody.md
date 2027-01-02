# Woody developer toolchain

Woody is the independently versioned developer CLI of Wood.

| Component | Responsibility |
|---|---|
| blood | Official language compiler and toolchain |
| Wood | Repository/ecosystem and reusable wood.* libraries |
| woody | Developer workflow, verification, codegen, protocol and language tooling |
| woctl | Product CLI, service invocation and user functionality |
| just | Repository bootstrap and engineering orchestration |

Bootstrap does not depend on Woody.

    just bootstrap
    just fetch
    just build-woody
    just woody --help
    just woody retry-delay 3
    target/woody api-info openai-responses

The existing protocol roundtrip, metadata, retry-delay and offline smoke
commands are retained. Native help/version use standard CLI command
derivation. The old run recipe is a transitional task-runner synonym,
not a second executable or command implementation. Woody is built from
apps/woody with namespace wood.app.woody. wood.cli is for reusable
infrastructure; woctl stays in wood.app.woctl.

Keep Woody a thin composition root over reusable libraries, with deterministic
machine stdout, stderr diagnostics, narrow explicit capabilities, no mandatory
client wrappers, and only implemented command groups. Progressively add
workspace/package/dep analysis, meaningful engineering verification,
schema inventories and generation, PEG grammar inspection/generation, dialect
language tooling and query evaluation.

See [Grammar First](grammar-first.md) for the language workstream.

## Grammar inspection

    woody peg ast grammar.peggy
    woody peg ast - < grammar.peggy
    woody peg check grammar.peggy

The portable bootstrap parser supplies a versioned Wood-native arena AST
(wood.peg.ast/1), UTF-8 byte spans, UTF-16 literal/code-unit data, raw embedded
code text and source identity. Input is limited to 1 MiB, strict UTF-8. JSON
stdout is clean, failures are typed structured JSON stderr. The AST itself is syntax-only; no embedded code is executed.
File I/O is declared only in the Woody native app, not the portable peg package.

    woody peg check grammar.peggy
    woody peg check --syntax-only grammar.peggy
    woody peg fmt grammar.peggy
    woody peg generate grammar.peggy --target blood

The default check now performs the documented local semantic subset; pass
--syntax-only for syntax admission alone. The scoped formatter writes the
result to stdout without editing the file. The Blood generator emits
standalone action-free recognition source on stdout (or typed captures with
--capture); unsupported targets
or semantics are explicit errors. It does not compile or execute the
generated source automatically. See the documented limitations.

## Immediate query feedback

    woody query doc eval --query query.json --input record.json
    echo '{"age":20}' | woody query doc eval --query query.json --input -

Document queries are lowered directly into a reusable typed predicate;
the JSON result contains matches and truth (true, false or unknown). Normal
nonmatch is a successful evaluation, not an error. At most one source may
use stdin; errors are JSON diagnostics on stderr. No text parser, external
runtime or arbitrary callbacks are used.

## Workspace inspection and trusted local script execution

    woody workspace list --workspace .
    woody workspace inspect --workspace . wood.api.openai
    woody run --dep wood.peg script.blood -- arg
    woody run --dep wood.api.openai --dep wood.api.anthropic --dep wood.lang.miniquery --dep wood.query.doc script.blood -- arg

Workspace inspection emits the pinned Blood compiler's native JSON package
graph or package metadata, without interpreting `package.blood` itself.
Inspection does not grant package access. `run` requires a trusted local
`.blood` source declaring `namespace wood.script` and `pub fn main()`.
Repeat `--dep` to request local public libraries under `pkg/` explicitly.
Compiler metadata resolves their runtime and test dependency closures;
Blood 0.0.30 requires test dependency members even when tests are not run.
Woody preserves package manifests, excludes separately owned nested package
roots unless selected, and refuses external, internal/app/example,
host-capability, FFI, and executable dependencies. Transitive package
placement does not grant the script direct access to them. Generated app
manifest grants only Stdio and Env; no tests are executed.

Compiler selection is `--blood`, `BLOOD_BIN`, bootstrapped local 0.0.30
release, then PATH; actual version is checked. Cache selection is
`--cache-dir`, `BLOOD_CACHE_DIR`, then `$XDG_CACHE_HOME/wood/woody-script` or
`$HOME/.cache/wood/woody-script`. Caches
must be outside the checkout. On supported Linux/macOS hosts the temporary
workspace is created outside the checkout using the system `/tmp` base,
with its isolated HOME, TMPDIR and store. The reusable compiler cache is
kept outside both original and temporary checkout boundaries. The package graph and package
capabilities are checked again after staging, then Blood resolves the
staged lock offline and executes the script with stdin/stdout/stderr
inherited and its exit status returned. The original checkout and lock
are not edited; staged paths are temporary. Only a small allowlist of
compiler environment variables is inherited. Bounded source copying and
metadata inspection are practical isolation guards, not a security sandbox.
Do not run untrusted local scripts or use this feature as an arbitrary
remote execution service. Concurrent edits to the original trusted source
are not a transactional snapshot; rerun after edits if staging detects a
metadata change.

## MiniQuery inspection, evaluation and formatting

    woody lang miniquery parse "CASE WHEN a > 0 THEN a*2 ELSE 0 END"
    printf '%s' '2+3*4' | woody lang miniquery parse --stdin
    woody lang miniquery fmt --frontend generated "1+2*3"
    echo '{"a":4}' | woody lang miniquery eval --frontend generated --mode scalar --query "CASE WHEN a > 0 THEN a*2 ELSE 0 END" --input -
    echo '{"age":20,"name":"x雪"}' | woody lang miniquery eval --frontend generated --mode predicate --query "age >= 18 AND name LIKE 'x_'" --input -

The generated path uses the exact Wode Main grammar closure through the
public typed AST, strict native formatter, shared expression lowering and
compiled value evaluator. Parse always uses the generated frontend. The
versioned AST JSON retains UTF-16 text and exact binary64 bits (including
overflow); scalar results contain explicit kind, value, and number bits.
Predicate mode keeps true, false and unknown distinct with the existing
matches/truth result. Errors are structured stderr, exit 2 with empty stdout.
There is no fallback from the generated frontend to the handwritten parser.

For compatibility, plain fmt/eval still default to the legacy handwritten
predicate frontend; scalar mode requires generated. Generated resource and
diagnostic policies differ, not just supported syntax. See [MiniQuery](miniquery.md)
for command and library boundaries, differential corpus and examples.

For the explicit semantic binding prototype, generate typed source from
a grammar and a separately reviewed, versioned local manifest:

    woody peg generate grammar.peggy --target blood --capture --bindings bindings.json

The version-1 manifest binds exact opaque code bodies and byte spans to trusted
Blood hook function names. Version 2 additionally declares the exact ordered
lexical label names for the supported scoped subset. Generation validates bindings but does not execute
the grammar code or the compiled hooks. The generated module and the
developer's separately written hooks must be compiled together. See
[semantic fixture and limitations](../tools/peg-semantic/README.md).
