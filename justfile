set positional-arguments

default:
    @just --list

bootstrap:
    ./scripts/bootstrap --wasmtime

fetch:
    ./scripts/wood fetch

doctor:
    ./scripts/wood doctor

check:
    ./scripts/wood check

lint:
    ./scripts/wood lint

test *args:
    ./scripts/wood test "$@"

build:
    ./scripts/wood build

build-woody:
    ./scripts/wood build-woody

woody *args:
    ./scripts/wood woody "$@"

run *args:
    ./scripts/wood run "$@"

bench:
    ./scripts/wood bench

size *args:
    ./scripts/size "$@"

contracts:
    ./scripts/wood contracts

wode-reference:
    ./scripts/verify-wode-reference.sh pkg/api/openai/fixtures

wasm *args:
    ./scripts/wood wasm-test "$@"

wasm-test *args:
    ./scripts/wood wasm-test "$@"

wasm-plan *args:
    ./scripts/wood wasm-plan "$@"

clean:
    ./scripts/wood clean

ci:
    ./scripts/wood ci

# woctl portable product executable; Woody is the separate developer toolchain.
woctl *args:
    ./scripts/wood woctl "$@"

wasm-browser:
    ./scripts/wood wasm-browser

# Optional browser host validation (Node only for this specific integration).
browser-host-test:
    node --test examples/woctl-browser/host.test.mjs examples/woctl-browser/stream.host.test.mjs examples/woctl-browser/stream_abi.test.mjs examples/woctl-browser/remote.host.test.mjs examples/woctl-browser/remote.abi.test.mjs examples/woctl-browser/ui.host.test.mjs

# Optional native TLS validation; independent of portable/default CI.
tls-test:
    ./tools/tls-fixture/run.sh
    ./tools/tls-fixture/run-service.sh

schema-inventory:
    python3 scripts/schema-inventory.py check
    python3 scripts/test-schema-inventory.py
    python3 scripts/test-google-schema-inventory.py
    python3 scripts/wire-contract-inventory.py
    python3 scripts/test-wire-contract-inventory.py

# Opt-in producer tooling; no runtime consumer dependency.
codec-gen-check:
    python3 tools/codec-gen/generate.py --check
    python3 tools/codec-gen/test_codec_gen.py

# Optional pinned grammar-description oracle (no embedded-code execution).
peg-reference wode peggy:
    node scripts/check-peg-reference.mjs "{{wode}}" "{{peggy}}"

# Actual Woody syntax AST comparison to pinned Peggy and Wode sources.
peg-native wode peggy: build-woody
    node scripts/check-peg-native.mjs target/woody "{{wode}}" "{{peggy}}"

# Verify the checked-in standalone action-free recognizer and native/WASM outputs.
peg-generated-check scratch:
    ./tools/peg-generator/verify.sh "{{scratch}}"

# Repository development and independent reference checks only.
dev-bootstrap:
    pnpm install --frozen-lockfile --ignore-scripts

reference-fetch:
    pnpm reference:fetch

reference-test: build-woody
    pnpm reference:typecheck
    pnpm test:reference
    pnpm test:reference:bun
    node tools/peg-wode-search-production/typed-goldens.cjs
    node tools/peg-wode-search-wrapper/prepare-reference.mjs
    node tools/peg-wode-search-wrapper/oracle.mjs

query-jsonl-test: build-woody
    python3 scripts/check-query-jsonl.py target/woody

# Native script host smoke; caller supplies external pinned compiler/cache.
woody-script-test: build-woody
    ./scripts/test-woody-script.sh

# Explicit per-query PEG bridge verification; browser is a separate hosted gate.
peg-query-host-test:
    PEG_QUERY_WASM=target/peg-query.wasm PEG_QUERY_CORPUS=tools/peg-broader-bench/class-corpus.json node --test examples/peg-query-browser/host.test.mjs examples/peg-query-browser/workspace.test.mjs

peg-query-bun-test:
    PEG_QUERY_WASM=target/peg-query.wasm PEG_QUERY_CORPUS=tools/peg-broader-bench/class-corpus.json bun test examples/peg-query-browser/host.test.mjs examples/peg-query-browser/workspace.test.mjs

peg-query-browser-test:
    PEG_QUERY_WASM=target/peg-query.wasm PEG_QUERY_CORPUS=tools/peg-broader-bench/class-corpus.json node --test examples/peg-query-browser/browser.test.mjs

# Check recorded parser benchmark provenance and raw statistics offline.
peg-receipts-test:
    python3 -m unittest discover -s tools/peg-receipts -v

# Opt-in typed Search host bridge; actual browser on hosted CI only.
search-query-host-test:
    SEARCH_QUERY_WASM=target/search-query.wasm SEARCH_QUERY_CORPUS=tools/peg-wode-bench/search-grammar-corpus.json node --test examples/search-query-browser/host.test.mjs

search-query-bun-test:
    SEARCH_QUERY_WASM=target/search-query.wasm SEARCH_QUERY_CORPUS=tools/peg-wode-bench/search-grammar-corpus.json bun test examples/search-query-browser/host.test.mjs

search-query-browser-test:
    SEARCH_QUERY_WASM=target/search-query.wasm SEARCH_QUERY_CORPUS=tools/peg-wode-bench/search-grammar-corpus.json node --test examples/search-query-browser/browser.test.mjs


# Optional independent Draft 2020-12 oracle; requires jsonschema==4.26.0.
jsonschema-reference:
    python3 scripts/check-jsonschema-cardinality.py
    python3 scripts/check-jsonschema-prefix.py
    python3 scripts/check-jsonschema-contains.py
    python3 scripts/check-jsonschema-dependencies.py
    python3 scripts/check-jsonschema-conditional.py
    python3 scripts/check-jsonschema-exclusive.py
    python3 scripts/check-jsonschema-property-names.py
    python3 scripts/check-jsonschema-content.py
    python3 scripts/check-jsonschema-pointers.py
    python3 scripts/check-jsonschema-annotations.py
    python3 scripts/check-jsonschema-constraints.py
    python3 scripts/check-jsonschema-schema-admission.py
    python3 scripts/check-jsonschema-nested-defs.py
    python3 scripts/check-jsonschema-prepared.py
    node scripts/check-jsonschema-regex-reference.mjs

# Optional pinned Wode format/optimizer references. Pass the verified
# ts-pattern 5.9.2 dist/index.cjs path documented in the tool READMEs.
search-format-reference ts_pattern:
    node tools/peg-wode-search-format/prepare-reference.mjs
    TS_PATTERN_MODULE="{{ts_pattern}}" node tools/peg-wode-search-format/oracle.mjs

search-normalize-reference ts_pattern:
    node tools/peg-wode-search-normalize/prepare-reference.mjs
    TS_PATTERN_MODULE="{{ts_pattern}}" node tools/peg-wode-search-normalize/oracle.mjs

# Development-only, exact byte accounting. This does not execute the parser or time anything.
search-host-byte-accounting:
    node tools/search-host-phases/lengths.mjs | cmp - tools/search-host-phases/lengths.json
    python3 tools/search-host-phases/audit-receipt.py | cmp - tools/search-host-phases/transport-accounting.json

miniquery-value-reference wode peggy:
    node tools/peg-wode-miniquery-value/oracle.cjs "{{wode}}" "{{peggy}}" --check

peg-named-pluck-reference peggy:
    node tools/peg-named-pluck/oracle.cjs "{{peggy}}" --check

miniquery-wrapper-reference wode peggy:
    node tools/peg-wode-miniquery-wrapper/oracle.cjs "{{wode}}" "{{peggy}}" --check

miniquery-values-reference wode peggy:
    node tools/peg-wode-miniquery-values/oracle.cjs "{{wode}}" "{{peggy}}" --check

miniquery-expr-reference wode peggy:
    node tools/peg-wode-miniquery-expr/oracle.cjs "{{wode}}" "{{peggy}}" --check

miniquery-alias-exprs-reference wode peggy:
    node tools/peg-wode-miniquery-alias-exprs/oracle.cjs "{{wode}}" "{{peggy}}" --check

miniquery-main-reference wode peggy:
    node tools/peg-wode-miniquery-full/oracle.cjs "{{wode}}" "{{peggy}}" --check main

miniquery-full-reference wode peggy:
    node tools/peg-wode-miniquery-full/oracle.cjs "{{wode}}" "{{peggy}}" --check full

json-unique-reference:
    python3 scripts/check-json-unique.py

miniquery-ownership-ab-check:
    python3 tools/peg-wode-bench/main-profile/check_receipt.py --self-test

json-pointer-lookup-reference:
    python3 scripts/check-json-pointer-lookup.py

miniquery-native-format-reference wode:
    node tools/miniquery-native-format/oracle.mjs "{{wode}}" --check

json-decimal-reference:
    python3 scripts/check-json-decimal.py

miniquery-shared-value-reference wode:
    node tools/miniquery-shared-value/oracle.mjs "{{wode}}" --check

miniquery-resource-boundary-reference wode:
    node tools/miniquery-resource-boundary/oracle.mjs "{{wode}}"

json-divisibility-reference:
    python3 scripts/check-json-divisibility.py

# Independent actual generated-front-end CLI comparison; explicit pinned Wode checkout.
miniquery-cli-reference wode receipt="target/miniquery-cli-reference.json":
    node tools/woody-lang-miniquery/oracle.mjs target/woody "{{wode}}" "{{receipt}}"

# New external-workspace generated parser workflow; reference tooling optional.
peg-standalone-check scratch *args: build-woody
    ./tools/peg-standalone/verify.sh "$@"

# Independent official object-member JSON Schema goldens; optional dev JS.
jsonschema-member-reference:
    node scripts/check-jsonschema-member-official.mjs

# Actual bounded native HTTP streaming with literal-localhost fixture.
http-stream-test:
    ./scripts/wood http-stream-test

anthropic-http-stream-test:
    ./scripts/wood anthropic-http-stream-test

sqlite-transaction-reference: build-woody
    node tools/peg-wode-sqlite-transaction/oracle.mjs .wood/reference/wode node_modules/peggy --check
