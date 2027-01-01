# Typed Search browser bridge (opt-in example)

This example runs the portable `wood.lang.search` **typed Main grammar**
through the existing freestanding PEG v1 host transport. It is not the
Wode `parseSearch` wrapper, the full MiniQuery dialect, or a general public
PEG capture API. It does not link the PEG generator or execute JavaScript
grammar actions. Guest Blood code calls `parse_units`, then serializes the
typed Query directly into the existing independent oracle's tagged JSON
shape. In particular, raw UTF-16 units, finite IEEE binary64 bits,
negative zero, optional range endpoints, explicit interval flags and
ordered child expressions are preserved.

The host transport is shared unchanged with `examples/peg-query-browser`.
The ABI accepts implicit Main or explicit UTF-16 "Main", rejects other
start names, and reports typed limits/errors distinctly from ABI failures.
The guest rejects output buffers above 64 KiB; callers must supply
`outputCapacity: 65536` for the complete corpus (two realistic outputs
exceed the generic host's 4096-byte default). Overflow is fail-closed;
no implicit resize/replay. A reusable workspace is optional, fixed-size,
and explicitly closed.

## Reproduce

From a Wood checkout with the production Search package and full grammar
benchmark corpus:

```sh
blood check wood.examples.search_query_browser --offline
blood lint wood.examples.search_query_browser --offline
blood build wood.examples.search_query_browser.run --release --emit cdylib --target wasm32-unknown-unknown --offline -o target/search-query.wasm
export SEARCH_QUERY_WASM="$PWD/target/search-query.wasm"
export SEARCH_QUERY_CORPUS="$PWD/tools/peg-wode-bench/search-grammar-corpus.json"
node --test examples/search-query-browser/host.test.mjs
bun test examples/search-query-browser/host.test.mjs
# only on the authorized hosted browser runner with Playwright Chromium:
node --test examples/search-query-browser/browser.test.mjs
```

The pinned corpus SHA256 is
`aea817a131e2f0238ad82abd78f9b1002123f6e2867410bf310e7f8c023130a2`.
The exact 506 baseline Main cases and six extended realistic Main cases
are all accepted; 75 upstream golden expectations are included in the
baseline, not additional. Tests cover both fresh caller allocations and
the existing fixed workspace, exact output parity, typed budgets, bad
start rule, lone surrogates, malformed ABI, overflow and cleanup. Strict
subrule rejection cases are intentionally excluded because the public
typed interface allows only Main. Browser parity uses the same portable
preflight inside the renderer; no fallback parser or browser-launch
workaround.

## Later measurements

Do not compare this bridge directly with the historical full-grammar
kernel timings. A future receipt must establish exact value parity
before measuring each mode independently: direct Peggy Main normalized
values, Blood guest kernel, full fresh host query, and optional reused
workspace. Include input allocation/UTF16 copy, guest parse/projection/
encode, output copy/decode and frees in end-to-end query time; measure
phase breakdown separately. Browser timings should run the identical
benchmark loop in the renderer, excluding Playwright IPC, fetch,
instantiation and DOM, and record browser/Node/Bun on the same runner
where possible. No runtime timing is performed by these preflight tests.
