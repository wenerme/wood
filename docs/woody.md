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

## Trusted local script execution

    woody run --blood /path/to/blood --cache-dir /external/cache --dep wood.peg script.blood -- arg

Script source declares `namespace wood.script` and `pub fn main()`.
Alternatively supply `BLOOD_BIN` and `BLOOD_CACHE_DIR` in the host environment.
Repeat --dep to request supported pure libraries explicitly: wood.peg,
wood.json, wood.query.expr, wood.query.eval, wood.query.doc. Woody creates
a temporary workspace and copies the small declared package dependency
closure; it uses a locked offline Blood 0.0.30 invocation with stdin/stdout/
stderr inherited and returns the script exit code. The original checkout
and its lockfile are not edited. Only Stdio and Env are granted to the
script package; the compiler itself runs as a native child process.
The staged build directory (including diagnostic paths) is temporary.
Use a compiler cache outside the temporary checkout and never use this
command for untrusted scripts: offline resolution is not an OS sandbox.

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
