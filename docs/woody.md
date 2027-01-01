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
stdout is clean, failures are typed structured JSON stderr. Check currently
means syntax-only; no semantic validation, execution, or parser generation.
File I/O is declared only in the Woody native app, not the portable peg package.

    woody peg check grammar.peggy
    woody peg check --syntax-only grammar.peggy
    woody peg fmt grammar.peggy
    woody peg generate grammar.peggy --target blood

The default check now performs the documented local semantic subset; pass
--syntax-only for syntax admission alone. The scoped formatter writes the
result to stdout without editing the file. The Blood generator emits
standalone action-free recognition source on stdout; unsupported targets
or semantics are explicit errors. It does not compile or execute the
generated source automatically. See the documented limitations.
