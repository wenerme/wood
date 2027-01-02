# Integration verification — 2027-01-02

Base c897d841046644b1ba0aa861c83926e12da4b38c; verified source candidate
a702590e646ff3ecc48e69450ba79d99ab9936e3 (tree fc4bf40d1bb58ecc8567f849af5a98e4900e3bab).
Subsequent documentation-only clarifications and this record do not change
compiled source.

- Pinned Blood 0.0.30 frozen five dependencies, check and lint zero
  findings; uncached native 1623/1623 passed, no skips/refusals/failures.
- Node 26.15.1 and Bun 1.5.0 full reference tests 30/30 each, TypeScript
  check passed; canonical inventory and 9 inventory self-tests passed.
- WASM registry 162 build commands/163 assertions; historical
  144 builds/145 assertions exact unchanged, selector negative controls passed.
- SQLite DROP and six non-ADD ALTER TABLE actions: 39 exact bounded-rule
  closure, 19 reviewed bindings, deterministic regeneration byte-identical.
  Pinned Peggy 1609 cases (806 accepted, 803 nonmatches); actual full
  pinned Wode parser and formatter match all 806 accepted, with six
  full-parser accepts outside this bounded interface. Independent native
  executable and actual freestanding Wasmtime check passed; WASM SHA256
  57e66d55329b5922745996451d1fff85624c609f74d6356eba8ea0b502d8a36b.
  No database execution or full ALTER coverage claim.
- Anthropic typed direct HTTP SSE: actual native localhost 8 scenarios,
  typed delta before gated EOF, exact tool argument large integer/unicode,
  cancel and provider fault leave three unconsumed bytes, truncation,
  missing terminal, status/media admission, exactly one POST/dial and zero
  open handles, no replay or real provider/tool execution.
- Anthropic typed inert result metadata: four change-record variants,
  39 canonical sites and 78 typed-only dimensions, previous coverage
  untouched. Actual freestanding Wasmtime check passed; WASM SHA256
  a8e6a47105c239a7b1cb0225b11dc350c42ec70d4f1827d11f9a007d7e18ed05.
  No browser control, downloads, file access or actual tool execution.
- Google CountTokens: typed versioned native operation and pinned SDK
  offline reference, native nested GenerateContent configuration distinct
  from SDK; scoped 33/33 operation tests.
- JSON Schema child read accessors replace repeated whole-map cloning in
  three real consumers, preserving emitted schema and behavior; scoped
  Native 284/284 with independent official Boolean vectors.

Previous main 6f11a66 hosted Linux and macOS and publish job all succeeded
(run 53295335031), public prerelease tag/asset metadata verified.
Current base c897d84 Linux CI succeeded (run 53296738457), macOS queued at
this boundary. Hosted CI and release for this integrated source are not
inferred from local results.
