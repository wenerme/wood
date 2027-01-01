# woctl: CLI as an embeddable capability

## Verified first vertical slice

Wood's existing `wood` executable remains unchanged. `apps/woctl` is a
native composition root; the internal `common.woctl` package owns its command
definitions and execution. The same command definitions are compiled into
`examples/woctl-browser` (freestanding, no WASI). Both run typed
`Retry.delay` through the selected Blood service layer and the explicit
dynamic service contract. No duplicate JS parser or implementation.

```sh
just build
target/woctl --help
target/woctl --version
target/woctl service list
target/woctl service describe retry
target/woctl service call retry delay --input '{"attempt":3}'
target/woctl retry-delay 3
printf 'hello' | target/woctl cat
WOCTL_CONTEXT=local target/woctl context current
just woctl service list
```

The two invocation forms return the same JSON object, `{"delay_ms":2000}`.
The catalog is an explicitly supplied list of configured instances; a
description is discovery, not an authorization to call an operation.

## Blood first

The pinned 0.0.30 compiler ships **std/cli**. `@derive(cli.Command)` produces
typed arguments, nested commands, default/layout, repeated flags, negatable
booleans, generated help/version/completions, validation and `cli.Usage`.
Use the standard parser and its code/message/kind. `wood.cli.parse` fills
only the missing portable explicit argv/env interface: pure `cli.parse` omits
env, and `cli.try_parse_env_as` reads the injected std.sys.Env layer; no
native process environment is read by the portable layer. The native app
takes one explicit snapshot and passes it to the same command logic.
No custom tokenizer, generic registry, reflection-based DI or Node CLI.

The reusable packages `wood.cli.io`, `wood.cli.parse`, `wood.config`,
`wood.service` and `wood.service.remote` all have caps: []. The application
can compose narrow services; `cat` implements only the portable I/O effect,
not a global Host. The native root uses [.Stdio,.Env,.Fs], and the WASM host
uses explicit caller buffers. The existing apps/wood package name
`wood.cli` is reserved (no namespace collision); new application is
`wood.app.woctl`.

## I/O and cancellation

`wood.cli.io.Stdio` is an injected binary read/write effect. Reads return
a nonempty bounded chunk or definitive EOF, never ambiguous empty progress.
Reads and writes have a 64KiB maximum; `read_all` probes one extra byte
to distinguish exact-limit EOF from overflow and does not retry consumed
input. `write_all` sends bounded chunks in sequence. A failure does not
replay or roll back already accepted chunks. Native adapter delegates to
`std.sys.Stdio.read_in_max` and no-SIGPIPE writes. Buffered invocation uses
an explicit fresh scoped collector layer, independent stdout/stderr limits,
and cancellable reads/writes; commands are identical. No background
unbounded buffer or implicit shared mutable global.

Native test starts a subprocess with stdin still open, sends binary bytes,
observes stdout before EOF, then sends more input and closes it; output
and exit verified. Cancellation is cooperative at operation boundaries;
a blocking native read cannot yet be interrupted by the caller. There is
no async scheduling, TTY interaction or unbounded output claim.

## Configuration / named contexts

`--context` > `WOCTL_CONTEXT` > current document context > default local
(for the absent document only). A profile value resolves explicit flag >
env > selected context > defaults and records the source. Unknown or
invalid contexts fail, not silently fall back. Commands need only the
capabilities they actually use; pure cat/env do not read a profile.

The native app's optional `WOCTL_CONFIG` selects a JSON file, for example:

```json
{"current_context":"local","defaults":[],"profiles":[{"name":"local","entries":[]},{"name":"work","entries":[{"key":"backend","value":"local"}]}]}
```

`WOCTL_CONFIG=/path/to/contexts.json target/woctl context use work` validates
then atomically replaces an explicit file. No path is created or mutated
without that variable; without one, context use reports unavailable.
Missing configured files initialize local on load; malformed, oversized
or inaccessible existing files fail closed. A native filesystem adapter
limits reads to 1MiB, uses no-follow regular-file reads and atomic writes;
concurrent writers are not a transactional CAS. Do not store credentials
in profile JSON. See [configuration](config.md).
The browser demo uses a readonly local document and intentionally rejects
persistent context switches. The local host refuses a remote-selected
backend rather than silently executing local; the remote runtime is
separately verified via injected offline transport, not a live HTTP host.

## Service runtime and remote contracts

`wood.service.Runtime` describes and invokes named operations dynamically.
Native services, layers and typed JSON codecs are still the static
implementation, not an alternate IoC model. `Operation.typed` derives
schema from the exact Blood input/output type. The JSON schema is descriptive;
the decoder handles field validation, and the boundary rejects malformed
DOM/duplicate keys before typed conversion. Service types, instances,
catalog membership, invocation authorization, endpoint selection and
credentials remain distinct. No global dynamic registration side effect.

`wood.service.remote` uses `wood.req` portable request declarations and
the selected Transport for Wode's GET /service/{id}/schema and POST
/service/{id}/call (and /call-bound where principal binding is declared).
Provider-native Discovery retains unknown raw data including large
numbers, projection exposes only shared metadata. Exact fake-transport
tests verify percent-encoded path segments, injected authorization,
explicit null and 204, fresh preflight for identity/principal/dryRun,
no redirect/downgrade fallback, and local/remote Runtime equivalence.
No discovery endpoint for a remote global service list was established;
the host must provide its authorized service catalog. Discovered
server-only methods need no new client code. No actual HTTP/TLS connection
or remote production invocation was attempted. Future native and browser
transports must refuse redirects as required, propagate cancellation,
and never infer authorization from annotations. See ADR 0009.

## Browser WASM host

```sh
just wasm-browser
just browser-host-test   # optional Node WebAssembly compatibility test
python3 -m http.server 8080 --bind 127.0.0.1
# open /examples/woctl-browser/ and select target/woctl-browser.wasm
```

`run(req_ptr, req_len, stdin_ptr, stdin_len, stdout_ptr, stdout_cap,
stderr_ptr, stderr_cap, out_len_ptr, err_len_ptr) -> i32` consumes a UTF-8
JSON request with argv and env strings and raw stdin. Outputs are independent
caller-owned byte buffers, each capped at 1 MiB; the host copies bytes,
refreshes views after memory growth and never retries automatically.
Nonnegative status is the command exit code, negative -1 malformed/limit
input, -2 output budget, -3 I/O failure. Raw callers must use distinct
valid allocations. The demo refuses imports and uses standard WebAssembly
rather than WASI or a JS runtime shim. A trap retires the instance.

The actual Blood freestanding build executes the same `common.woctl.run`
as native. Node WebAssembly tests compare representative native and guest
status/stdout/stderr verbatim (including help, errors, schema, service call,
context, Unicode env and binary cat). This is not itself a browser test.
The Linux CI browser-only optional package pins Playwright; it loads the
built module in real Chromium and exercises the UI. Run locally when
browser resources are available: `cd examples/woctl-browser && npm ci
&& npm exec -- playwright install chromium && npm test`. Ordinary Blood
check/test/build remain Node-independent.

M0 experiments with Blood 0.0.30: zero-import scalar and buffered ABI built;
an explicit extern `Host.emit(bytes:[u8])->u32` import observed two chunks
synchronously as borrowed bytes. Returning a JS Promise from that import
did not suspend guest execution (guest returned before callbacks ran).
Thus this buffered browser export is **not** interactive streaming. Future
async Fetch, filesystem and incremental browser stdin need a bounded
step/session/queue design or experimentally verified suspension support,
worker isolation, cancellation and backpressure. No claim of transparent
Asyncify/JSPI support. Native streaming and browser buffered parity are
separate gates.

## Next implementation stages

- Native HTTP/TLS and browser Fetch adapters for wood.req with explicit
  no-redirect policy, auth injection, limits and cancellation; connect
  configured contexts to the selected transport and runtime. Add real
  offline loopback server-only method discovery and direct invocation
  without a CLI rebuild; no real credentials required.
- Browser persisted virtual config, async step/session and true streaming
  before EOF in actual browser, plus native/browser cancellation semantics.
- Richer machine-readable errors and shell completion emission using the
  existing std/cli support; dedicated useful services and CLI commands
  driven by real reuse, not speculative wrappers.
