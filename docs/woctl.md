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

The dedicated `retry-delay ATTEMPT` command uses the existing typed
`retry.delay` contract in both native and browser remote hosts. A remote
context must explicitly configure service ID `retry`; the command does not
discover or select another service. The attempt and returned `delay_ms`
are unsigned 64-bit integers. A malformed result fails with a fixed
diagnostic; there is no retry of the invocation. Generic `service call`
continues to return arbitrary admitted JSON.


The two invocation forms return the same JSON object, `{"delay_ms":2000}`.
The catalog is an explicitly supplied list of configured instances; a
description is discovery, not an authorization to call an operation.

`service list` preserves the compact JSON array of IDs. Use
`service list --details` for a JSON object containing the selected
`context`, `backend`, `source`, `instances` and registered `types`.
Select an exact registered type identifier with `service list --type builtin.retry`
or `service list --type remote --details`. This filters configured instances
and the registered type descriptors independently, not by alias or case-folded
name. A registered type with no configured instances remains visible in
filtered details; an instance's type need not have a visible registered
description. Unmatched type IDs produce an empty snapshot; an explicitly empty
filter is invalid. No additional connection or request is made.

`service type info TYPE` exports one exact registered type's public descriptor,
in the same JSON shape as a `types` entry from `service list --details`.
`service type info TYPE --schema` exports only its declared public
configuration schema, including boolean schemas and exact numeric lexemes.
An absent schema, unknown or ambiguous type returns usage exit 2 without
inventing configuration. This follows Wode's independently registered
`ServiceSchema` and explicit [svc type info workflow](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/docs/woctl/development.md#discover-configured-services),
without legacy schema conversion or alias resolution. The library's
`ServiceType.to_value()` is the same public metadata serializer.

Registered-type inspection uses the selected backend but never resolves
instance routes or endpoint settings. A remote profile can inspect its
synthetic registered `remote` type with no instance or an invalid instance
name; this is not a remote provider capability probe. Neither metadata nor
a public configuration schema contains live configuration values or grants
permission to connect or invoke a service.

A registered type may also explicitly declare complete static operation
contracts via `ServiceType.declared_operations`. Inspect them offline with
`woctl service type info builtin.retry --methods`: this uses the same
portable operation serializer as live discovery but the returned `id` is
the type ID, never an instance selector. Only explicit input/output schemas
and hints are included; a static contract does not establish that an
instance exists or implements the operation. An undeclared method catalog
fails explicitly, distinct from a declared empty list. No method contracts
are inferred from an instance, provider alias or read-only metadata.
The built-in retry type and its live description share one
compiler-derived `Operation.typed<DelayInput,DelayOutput>` definition.
This follows Wode's [ServiceProvider.contract / ServiceMethodContract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/types.ts)
intent, without inventing schemas for incomplete Wode metadata.
`--methods` and `--schema` are mutually exclusive; normal type metadata
and catalog-list output do not include static method payloads.

Inspect one exact static method without loading an instance:
`service type method builtin.retry delay` returns the selected portable
operation descriptor (one element of the static methods array), and
`service type method builtin.retry delay --schema input` or `--schema output`
emits only its declared schema. This uses the registered type and exact
method identifiers, not the configured service ID. An undeclared method
catalog, missing method or absent output schema returns a fixed usage
diagnostic; an ambiguous or invalid static declaration fails closed even
when the selected method would otherwise be valid.
The library exposes `ServiceType.find_declared_operation` and
`Operation.description_value(.Full|.Compact)` for the same independent
inspection. No discover/call request, generated input example or
authorization inference occurs. Use `service describe NAME --method METHOD`
when actual instance discovery is needed instead.

Validate a sample using only the declared static method contract:
`service type validate builtin.retry delay --input '{"attempt":3}'` or
`service type validate builtin.retry delay --output '{"delay_ms":0}'`.
As with instance validation, the default input is `{}`, output selection is
exclusive with input, and `-` reads one bounded JSON sample from stdin.
The selected type must declare the method; invalid declarations fail
before stdin is read. This is structural validation under the supported
JSON Schema subset, not a guarantee of typed decoding, invocation, access,
or agreement with a live instance. No service route or request is created.

A portable consumer can import the full static method snapshot with
`ServiceType.from_method_descriptions(value)` or the standalone full
descriptor with `Operation.from_description_value(value)`. Both reuse the
same strict operation decoder as `Schema.from_operation_descriptions`.
Static type IDs are not configured instance IDs; these formats are
deliberately distinct. Imports retain object/boolean schemas, precise
number tokens and unknown schema keywords, but reject ambiguous keys,
compact summaries, unknown envelope fields and contradictory annotations.
They restore contracts only, never provider metadata, configuration,
identity, authorization or an implementation.


The local source is `local-catalog`; a selected remote context is
`remote-config`. Its list describes only explicitly configured
`remote_service` metadata, not a discovered remote global inventory.
Registered types remain visible without an instance. Missing remote
service gives an empty instance list; an invalid service ID fails closed.
Remote `readOnly: false` is conservative (not a write permission).

List projection does not initialize a transport/runtime, read authorization,
validate endpoint reachability or read stdin. The selected configuration
is still validated; an absent or invalid remote endpoint does not hide a
valid configured service. This differs from `describe` and `call`, which
still require an admitted runtime and transport. The buffered browser host
uses this same Blood catalog projection for remote context lists without
starting a remote Fetch session. Only the explicit public description and
public configuration schema fields from the supplied catalog appear.
Hosts may also declare optional instance key, title and summary and type
title/summary fields, following Wode's `ServiceInfo` / `ServiceSchema`.
A key is a descriptive short configuration name, not an automatic routing
alias: the exact configured ID remains the invocation selector.
`Catalog.find_instance_by_key` provides independent exact programmatic lookup;
ambiguous keys are not selected. None of these fields establishes caller
permissions;
connection options, endpoints and secrets are not included.

This follows Wode's configured service catalog separation:
[`IServiceCatalog`](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/catalog/IServiceCatalog.ts)
and [config-only discovery tests](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/service-catalog-view.test.ts).
The exact identifier filter and optional key metadata follow the pinned
[Wode memory catalog](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/catalog/createMemoryServiceCatalog.ts);
query, mutable registration and cursor pagination remain separate future work.
Wood intentionally does not reproduce Wode's provider alias/default
resolution or paginated catalog yet.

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
not a global Host. Native woctl additionally composes optional host-only HTTP
using `wood.req.http`, `http.ClientFetch`, literal lookup, and disabled TLS.
Only the native adapter/app declare the official HTTP capability ceiling; the
WASM host uses explicit caller buffers and does not depend on HTTP. The developer application is Woody (`wood.app.woody`);
the product application remains `wood.app.woctl`. The `wood.cli` namespace
is reserved for reusable CLI infrastructure.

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

`WOCTL_CONFIG=/path/to/contexts.json target/woctl context create work` adds
an empty profile without changing the persisted current context. `context use
work` explicitly selects it; `context remove work` removes a non-current
profile only (switch away first). Duplicate creation, unknown or invalid names,
and removal of the persisted current context are refused without writing. An
ephemeral `--context`/environment selection does not change which profile is
persisted as current. The native host validates then atomically replaces the
explicit file. No path is created or mutated without `WOCTL_CONFIG`.
Configure a named loopback service without hand-editing the document:

```sh
woctl context create fixture
woctl --context fixture context set backend remote
woctl --context fixture context set remote_url http://127.0.0.1:12345
woctl --context fixture context set remote_service demo
woctl --context fixture context get backend
```

`context get KEY` reports effective value/provenance or absence; `set` edits only
the selected profile, `unset` removes the override, and `set backend ''` is an
explicit empty override (not removal). Only the three known nonsecret settings
are admitted. Unsafe values and arbitrary keys are refused without printing
serialized configuration or credential values. Ordinary setting commands never
perform network I/O. See [configuration](config.md) for precise precedence and
browser persistence restrictions.

Missing configured files initialize local on load; malformed, oversized
or inaccessible existing files fail closed. A native filesystem adapter
limits reads to 1MiB, uses no-follow regular-file reads and atomic writes;
concurrent writers are not a transactional CAS. Do not store credentials
in profile JSON. See [configuration](config.md).
The browser demo uses readonly local unless a caller supplies an explicit
JSON snapshot or storage layer. Context creation, selection and removal stage a new snapshot through
Blood's Store; the host may commit it after successful completion. Its opt-in
Storage adapter permits only non-secret profile metadata and local/remote
backend identifiers, never arbitrary profile values, environment or stdin.
The browser composition has only the local runtime, so it refuses remote
selection rather than silently using local. Native remote profiles explicitly
select the host transport (see below); the same selection snapshot is used for
execution without reloading the profile. A failed selection is reported, never
retried as local.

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
Provider-native Discovery retains unknown raw data including duplicate extension
pairs and exact numeric lexemes. Admission validates the entire DOM (number
lexemes, object-buffer shape and depth) before inspecting known fields; the
shared schema projection exposes only known metadata under its stricter schema
rules. Exact fake-transport
tests verify percent-encoded path segments, injected authorization,
explicit null and 204, fresh preflight for identity/principal/dryRun,
no redirect/downgrade fallback, and local/remote Runtime equivalence.
No discovery endpoint for a remote global service list was established;
the host must provide its authorized service catalog. Discovered
server-only methods need no new client code.

The optional `wood.req.http` adapter uses the official Blood `http.Client`
service and an unwrapped ClientFetch layer in the native root. It rejects
invalid/framing headers, unsupported methods, non-loopback cleartext, and
URL fragments, translates repeated headers and binary bodies, and maps
errors without reproducing URLs or credentials. Response header bytes must
be UTF-8 (otherwise fail rather than silently change them). The upstream
client may supply default application/octet-stream on raw request bytes.
Response size and positive per-phase timeout are explicit. No redirect or
retry middleware; a returned 3xx is not followed. Arbitrary caller-supplied
http.Client layers must honor that same contract.

The **native remote vertical slice is restricted to literal IPv4 loopback**
HTTP until a verified audited TLS provider is chosen. The adapter can accept
HTTPS declarations with a separately supplied provider, but the CLI does
not enable HTTPS, arbitrary DNS, or external cleartext. Official Blood
0.0.30's TLS package warns of early pre-alpha unaudited cryptography; do not
treat it as a production TLS implementation. No production remote invocation
was attempted. The native app composes `tls.Disabled` for this loopback
milestone. Host-injected authorization is removed from the portable argv/env
snapshot and never stored in profiles; endpoint validation happens before
using it.

Example profile in the explicit `WOCTL_CONFIG` JSON document:

```json
{"name":"loopback","entries":[{"key":"backend","value":"remote"},{"key":"remote_url","value":"http://127.0.0.1:12345"},{"key":"remote_service","value":"demo"}]}
```

`target/woctl --context loopback service list` lists the configured service
ID without a network call. `service describe demo` and `service call demo
METHOD --input '{}'` query or invoke the server using the same CLI core.
For schema-driven callers, select a single discovered operation without invoking it:

```sh
woctl service describe retry --method delay
woctl service describe retry --method delay --schema input
woctl --context loopback service describe demo --method METHOD --schema output
```

Without options, `describe` retains the existing service JSON envelope. With
`--method`, it returns the same envelope with exactly one operation (including
known title, read-only and annotation metadata). `--schema input|output`
requires `--method` and emits only that native JSON Schema document, preserving
exact valid numeric lexemes and boolean-schema values. An unknown operation or
absent output schema returns usage exit 2 with fixed stderr and no stdout.
This selection is performed after one validated service discovery in both the
native and browser stepped hosts; it never sends a POST or follows discovery
with an automatic invocation. Invalid selector combinations fail before GET.
The full portable JSON operation description is also a reusable offline
snapshot, not merely CLI presentation. Use
`wood.service.Schema.operation_descriptions(.Full)` to export it
(`woctl service describe NAME` uses the same serializer), and
`wood.service.Schema.from_operation_descriptions(value)` to admit a saved
full snapshot without discovery or execution. Compact descriptions
(`.Compact`, or `--operations`) with actual operations cannot be imported
because they omit input schemas. The format supports native boolean schemas
and preserves unknown schema keywords and exact number lexemes; unlike
Wode tools publication, it is explicitly the portable Wood description.
Envelope/operation keys are closed, optional null fields and ambiguous or
duplicate metadata are rejected. Configured name and operation declarations
are descriptive only; no service metadata, credentials, identity declarations
or authorization may be reconstructed from this snapshot.

For a reusable structural check of one known contract, separately call
`wood.service.prepare_operation(schema, method, work_limit)`. It prepares
the input and optional declared output with the bounded
`wood.jsonschema.PreparedSchema` subset, using an independent work limit for
each schema's preparation. An unsupported declared schema causes explicit
failure; callers needing input-only preparation can instead prepare the
input schema directly. `PreparedOperation.validate_input(call, budget)`
requires the same service and operation names before evaluating the input.
`validate_output(sample, budget)` reports `ContractError.MissingOutputSchema`
when no output schema was declared.

Each evaluation charges the original schema's logical admission cost
against its own aggregate validation budget. The receipt is immutable and
does not import a Runtime, retry, authenticate, invoke, cache globally, or
assert that typed decoding and cross-field domain checks will accept a
sample. If the schema changes, prepare a new snapshot. The typed service
window example uses the same receipt for independent input/output samples
with an explicitly selected implementation.

These descriptions remain metadata, not an authorization or a schema instance
validator. The programmatic browser host retains its existing unsupported-command
ABI admission result for invalid argument combinations; valid selector queries
and post-discovery absence have identical stdout/stderr/exit semantics.

For explicit input-instance checking (separate from invoking a service):

```sh
woctl service validate retry delay --input '{"attempt":3}'
printf '{"attempt":3}' | woctl service validate retry delay --input -
woctl --context loopback service validate demo METHOD --input '{}'
woctl service validate retry delay --output '{"delay_ms":0}'
printf '{"delay_ms":0}' | woctl service validate retry delay --output -
```

`validate` parses one bounded JSON sample, discovers the named service exactly
once and checks the selected operation's input schema (default sample `{}`)
or, explicitly with `--output`, its declared output schema using the strict
[structural validation subset](jsonschema.md). There is no call, dry-run,
implicit authorization or POST: remote mode sends only its existing schema
GET, without the sample body. `--input` and `--output` are mutually
exclusive. Output validation does not invoke the operation or invent a value
for a missing output schema; it checks only the sample supplied by the caller.
It does not assert that later invocation will succeed or that the server-side
operation is safe. A successful validation
prints exactly `{"valid":true}` on stdout (exit 0). Diagnostics after discovery
are JSON on stderr, with no stdout:

- Exit 2: `schema_mismatch` (`instancePath`, `schemaPath`, `keyword`),
  `invalid_instance`, `unknown_operation`, or `missing_output_schema`.
- Exit 1: `unsupported_schema` or `invalid_schema` (`schemaPath`),
  or `validation_limit`.

Paths are JSON Pointers; the root is the empty string. A path exceeding 4096
bytes is omitted with `pathTruncated:true` to bound diagnostic output. Values
are never echoed; member names may appear in pointers. Validation uses fixed
one-million work units and the validator's depth/numeric bounds, in addition
to the 1 MiB input admission limit. Unsupported keywords in any branch fail
closed. Invalid JSON, empty method names and conflicting input/output selectors are usage failures before discovery;
the stepped browser API returns its established `unsupported-command` admission
error for these. Discovery/host failures retain existing fixed diagnostics.

The host may supply `WOCTL_REMOTE_AUTHORIZATION` for the configured endpoint;
no token is required for the public contract. Calls are limited to 1 MiB
responses and a 5-second timeout. An unconfigured service ID fails locally.
The deterministic offline loopback fixture generates method names **after**
compilation, changes the server-side method, discovers and calls it without
rebuilding (executable SHA unchanged), checks large JSON integers/null,
authentication and secret redaction, redirects, oversized response, unknown
services, unsupported endpoint types and no automatic retries.

The pinned compiler package manager locked `html`, `http`, `schedule`,
`tls`, and `tls.io` 0.1.0 from Blood v0.0.30 commit
`c28f09053cb2fdabfd3bd6ee6aa8222ad3614309` by blake3 hashes. The native
dependency grants are explicit; the package graph gate rejects these host
HTTP dependencies in the portable CLI/schema/service/browser closure.
See ADR 0009 and ADR 0010.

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
The separate compatible export `wood_cli_browser_run_config` appends
`config_out_ptr, config_out_cap, config_len_ptr` to those parameters
and takes an additional `config_json` string in request JSON. That string
contains the explicit document; raw bytes are validated before guest execution.
Only a successful staged save emits config bytes. The host's optional
`configStore` persists them after full output and allocator cleanup; without
a store, the result contains an explicit `configUpdate` for the caller.
`-2` covers config output overflow too; it never retries or persists.
A host can report `config-not-supported`, `config-storage-failure`
or `cancelled` in addition to guest ABI statuses.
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
This buffered export alone is **not** interactive streaming. The separate
CatSession transition is shared by the native `cat` loop and four explicit
freestanding guest-owned handle exports:

- `wood_cli_browser_stream_start(request, out_handle)`: admits only Cat
  using the same typed parser (other commands return unsupported).
- `wood_cli_browser_stream_step(handle, input, eof, output, out_len)`: emits
  one block, at most 16KiB, or reports a limit, terminal or cancelled state;
  no queue and no implicit retry. EOF is a separate explicit event.
- `wood_cli_browser_stream_cancel(handle)` and
  `wood_cli_browser_stream_close(handle)`: stop and retire handles; stale,
  closed, terminal and invalid handles do not produce output.

`loadWoodCliStream` drives Web ReadableStream demand with one outstanding
read, one awaited sink callback, two 16KiB guest transfer buffers and at
most one host output copy. A fresh instance per invocation prevents
late input from crossing runs. While the consumer is blocked the host
does not request another chunk. It rejects oversize chunks rather than
buffering unbounded input. The producer's own queue and a caller retaining
outputs are outside this host-owned bound; cancellation cannot undo bytes
a sink already received. It stops new reads/outputs immediately at an
async boundary. The initial streaming command is binary cat (stdout only);
other buffered commands still have independent stdout/stderr. No JS parser.

Node and Chromium tests use the compiled module, withhold both B and EOF
until exact 16KiB binary A is observed, stall sink demand, cancel while input
or output is pending, and assert no stale output in a fresh invocation.
The first actual GitHub Linux Chromium buffered gate passed at
[run 53152775755](https://github.com/wenerme/wood/actions/runs/53152775755)
on main 6c413daa; macOS passed native/WASM gates, not Chromium. The
incremental and storage reload gates also passed in real Chromium on [run 53155627615](https://github.com/wenerme/wood/actions/runs/53155627615); the remote Fetch acceptance passed in [run 53158807757](https://github.com/wenerme/wood/actions/runs/53158807757). Explicit browser Fetch for configured loopback describe/call uses a separate request-ID ABI. The browser demo exposes explicit local, streaming cat and remote fixture modes; selecting or preparing a fixture profile does not execute requests. See the [browser demo controls](browser-remote-fetch.md#browser-demo-controls). General asynchronous host operations and filesystem remain follow-up work. See [browser remote Fetch](browser-remote-fetch.md). JSPI feature detection may be explored; an ordinary
Promise import does not suspend a guest. No claim of transparent Asyncify
or JSPI integration.

## Service JSON from stdin

```sh
printf '{"attempt":3}' | target/woctl service call retry delay --input -
```

Use `--input -` to read one UTF-8 JSON document through the explicit host STDIO
service. The argument and stdin paths are bounded to 1 MiB; stdin is read in
chunks until EOF, with a separate exact-limit EOF probe. Invalid encoding,
malformed/trailing JSON and overflow fail before invoking the service, with
no replay. This is buffered JSON execution, not incremental service output;
the native cat pre-EOF behavior is distinct. The asynchronous browser remote host
accepts an explicit bounded `Uint8Array` stdin via an additive guest export;
it does not parse the JSON in JavaScript or forward incidental UI editor input.
See [browser remote Fetch](browser-remote-fetch.md).

## Next implementation stages

- Native TLS: the optional [AWS-LC fixture](../tools/tls-fixture/README.md) verifies pinned TLS 1.3 on Linux with a disposable CA; the early native wrapper is not production-audited. Keep the default woctl remote literal loopback-only until production policy is explicitly designed. Browser loopback Fetch has bounded response collection, no retries, cancellation and explicit request IDs; real Chromium verification is a separate gate.
- Generalize the bounded step model beyond binary cat only when a concrete
  streaming command needs input/host operations and two output channels;
  improve cancellation of blocking native reads and cross-tab config CAS if
  actual requirements justify them.
- Richer machine-readable errors and shell completion emission using the
  existing std/cli support; real services/commands driven by reuse, not
  speculative wrappers.


### Local command service failure reporting

The shared command core maps typed service errors to fixed, non-sensitive
diagnostics. Unknown service/operation or invalid invocation input returns
usage exit 2; service availability and invalid output/definition failures
return 1; runtime cancellation returns 130 like cooperative STDIO cancellation.
No error payload, request, endpoint or credentials are interpolated. Output
remains on stderr, with no success stdout. The browser asynchronous remote
session has its own transport failure/cancellation handling.

All native direct, local Runtime-adapted and browser stepped service calls now
perform the common typed call validation before building a request or issuing
schema preflight. Ambiguous duplicate JSON input cannot cause a preflight GET;
duplicate JSON outputs fail the same result validation. The direct declaration
and execution APIs expose typed InvalidInput/InvalidOutput; the native Runtime
maps them to its existing error variants. Valid requests and explicit identity,
principal and dry-run preflight behavior are unchanged.

Service descriptions optionally include the Wode operation title and known
annotations (readOnlyHint, destructiveHint, supportsDryRun). An absent object,
an empty object and explicit false are preserved; existing local operations
without annotations produce unchanged descriptions. The hints are descriptive
only, not authorization, execution, or approval decisions. Unknown annotation
keys remain in the original remote Discovery wire representation.


The separate [typed service window example](../examples/service-window/README.md)
demonstrates a local replaceable Blood service, compiler-derived closed schema
shape with exact numeric bound annotations, and typed caller admission/result
validation shared by local and remote Runtime layers. Independent golden
schemas and offline Wode-shaped transport fixtures exercise exact u64 values.
Its native fixture and freestanding exported smoke use the same deterministic
input/output contract without registering a production command or service.


For programmatic consumers needing Wode's native discovery declarations
rather than only the portable operation schema, call the existing
`wood.service.remote.describe(config, service)` through an explicitly
provided transport and inspect `Discovery.metadata()`. This pure typed
projection preserves optional service `id`, `name`, `provider` and
`readOnly`, the ordered `identities` list (including explicitly empty),
and optional `principalBinding:true`, as declared by the returned document.
`DiscoveryMetadata.to_value()` emits these known fields alone;
`Discovery.wire()` retains the complete original discovery DOM and unknown
extensions. The configured service selector remains independent. These
declarations neither select an execution identity nor establish permission,
and the projection performs no additional discovery or call.
The portable `wood.service.Schema.metadata` field is optional and carries
only reduced descriptive claims; it does not retain identity selectors. CLI
`service describe` continues to expose the portable operation description by default.
Wode's pinned [ServiceSchema](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/types.ts)
and [HTTP discovery client](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/createHttpServiceRuntimeClient.ts)
only define schema/call routes; the configured catalog is not a remote
listing endpoint.

### Typed local or remote service calls

Applications with an existing typed contract can invoke the selected
`wood.service.Runtime` directly through
`wood.service.invoke_typed<Input, Output>(service, operation, input)`.
The caller encodes the input and structurally decodes the validated response,
reporting input and output codec errors separately. The runtime is invoked
once; errors and cancellation propagate unchanged. No implicit discovery,
schema enforcement, authentication, replay or transport selection is added.
The caller retains domain validation, as in the service-window example.
For dynamic raw JSON values use `invoke(Call)`, which checks the original DOM.
A custom `std.Json` codec may normalize source values while encoding; the typed
helper validates the encoded representation, not unobservable pre-encoding
fields. This is not a general JSON Schema validator.


Context lifecycle commands (`list`, `create NAME`, `remove NAME`, `use NAME`)
operate on the complete validated configuration, independent of transient
`--context` or `WOCTL_CONTEXT`. This allows recovering a removed or stale
override. `current/get/set/unset` and runtime commands still resolve the
effective profile and reject unknown overrides; no silent fallback occurs.
`use` changes persisted current context, not the caller's shell environment.

Use `woctl service describe NAME --operations` for a compact,
machine-readable set of declared operation IDs, optional title/description,
annotations and conservative readOnly metadata. It copies `required`
only if the input schema explicitly has a unique top-level string array
(including an empty array, omitting malformed or absent declarations).
There is no nested/conditional inference, no input/output schema payload,
no synthesized request example, no permission grant or invocation.
It requires one explicit discovery; cannot combine with --method or --schema
or --metadata.

Use `woctl service describe NAME --metadata` for the explicit reduced metadata
projection. It returns the configured routing ID as `configuredId`, distinct
from the optional provider's `metadata.declaredService` (id, name, provider,
readOnly). It includes only the number of declared identity entries, not unique
or usable identities. A present, empty selector list yields `identityCount: 0`;
missing declarations are omitted. The optional `principalBinding` field is a
descriptive boolean. No raw identity selectors, principal values, credentials,
headers or unknown wire extensions are projected. The permitted declaration
strings are arbitrary provider claims, not a content-level redaction boundary.
These claims do not imply
authorization, select identities, or change the route. The native and stepped
browser paths use the same single discovery, with no new invocation.
This view cannot be combined with --operations, --method or --schema and
does not change the default full or compact operation outputs.

Use `woctl service describe NAME --wode-tools` to export portable operation
contracts in Wode's `ServiceSchema.tools` discovery shape. Unlike full
description, it is a protocol publication projection: no configured ID,
declared service metadata, identities, principal binding, credentials or
unknown operation-level extensions are synthesized or exported. Known schema
objects (including their extension keywords and exact numeric lexemes),
optional title, description, output schema and annotations are retained.
An explicit local read-only summary of true becomes `readOnlyHint:true`;
a default false does not invent an explicit false annotation. A valid
portable boolean JSON Schema cannot be published through this Wode
contract, which requires object schemas; export fails with fixed stderr
and no stdout. This is a discovery-only view (one GET in remote mode),
mutually exclusive with `--metadata`, `--operations`, `--method` and
`--schema`.

Library/server adapters may use
`wood.service.remote.Discovery.from_operations(schema)` to publish this
same operation-only contract without any host effects. This is not a
lossless reconstruction of provider-native discovery; use the explicit
`Discovery.wire()` on an original admitted native document for its raw
fields. The generated publication provides no access or identity grants.

Server adapters may independently decode a Wode-style call body with
`wood.service.remote.CallEnvelope.from_value(service, route, raw)`. Pass
the service ID and ordinary/bound route admitted by the actual host; the
body cannot override them. The decoding maintains exact JSON number lexemes,
requires `toolName` and `input` (including explicit null), and deliberately
rejects unknown top-level fields, duplicate fields, malformed values and
wrong optional field types. This strict owned-contract admission does not
preserve arbitrary call-envelope extensions. The bound route requires a
nonblank string principal, while the ordinary route rejects a supplied
principal rather than permitting downgrade. Nonblank principal bytes are
retained unchanged.

`call()` and `requested_context()` expose the admitted request and
**requested**, not verified, context independently. Direct decoding does not
verify authentication, provider identity, principal bindings, service
permissions, selected method schemas, read-only hints or dry-run safety.
Hosts must enforce those separately before explicitly invoking an
implementation. A host adapter that cannot interpret requested context may
use `incoming.context_free_call()` instead of the unrestricted `call()`
projection. It fails with `ContextRequired` if either identity or principal
was supplied, even an empty identity. The typed service-window fixture makes
this check before the explicit `wood.service.invoke` and rejects both
context-bearing routes before any selected implementation can run.
This checks absence of requested context, not permission to execute; the
host still owns authentication and operation policy.

The existing client request builder shares the known-field
serializer but its explicit discovery/preflight and route-selection behavior
is unchanged. No server transport, new network action or automatic dispatch
is introduced. See Wode's pinned [remote host contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/docs/woctl/patterns.md#流与宿主).

Native remote invocation and the stepped host return the same fixed
diagnostics for invalid admitted output DOM and failed common schema
projection. Malformed wire, HTTP status, transport and failed preflight
remain generic and scrubbed. These are structural failures, not a remote
provider's error payload or authorization inference; cancellation and
request counts are unchanged.


Structural service validation admits the raw instance before requesting
discovery. Duplicate nested object keys, malformed instance DOM and an
exhausted instance work budget do not cause a GET. Native/local buffered
commands retain their precise JSON diagnostic and exit code; stepped
remote admission uses the existing unsupported-command ABI result with
no request. The remaining admission work budget is consumed by the same
schema preflight and evaluation, not reset nor rescanned.

### Programmatic stepped response diagnostics

The portable `wood.service.remote.Session.response_diagnostic()` reports
a terminal response-admission failure independently of the established
`Outcome` and fixed CLI error text. It distinguishes a description GET,
a preflight GET for a call, and a call POST, with a reduced reason
(`NoResponse`, `HttpStatus`, `InvalidUtf8`, `InvalidJson`).
The pinned [Wode HTTP client](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/createHttpServiceRuntimeClient.ts)
similarly distinguishes an HTTP status failure from invalid JSON without
disclosing the response body. The diagnostic carries no response body,
headers, route, request data, identities or credential details. It does
not diagnose semantic schema errors or infer that an invocation executed.
No retry, discovery, fallback, authentication or CLI behavior changes.
Finishing or cancelling the session clears the diagnostic.

### Typed Wode call body construction

A caller can encode its concrete request DTO with `wood.service.encode_input`
and construct a common `Call`, then use
`wood.service.remote.CallEnvelope.new(call, route, context)` to admit the
body directly. This is the same typed route and input admission used by
`CallEnvelope.from_value`. `route()` exposes the explicitly supplied
ordinary/bound route, while `to_value()` emits only the Wode body fields
(`toolName`, `input` and explicitly supplied requested context), as defined
in the pinned [Wode service contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/types.ts).
The factory is not an HTTP declaration executor or an authentication
boundary. It cannot verify or authorize a caller, select a route from
untrusted data, or run the call. Existing outbound request behavior is
unchanged.

### Explicit native discovery declaration

`Discovery.from_declaration(common_schema, metadata)` constructs the Wode
discovery DTO from authored operation contracts and a separate native
`DiscoveryMetadata` value. This complements `Discovery.from_operations`,
which still emits operations only with identical bytes. Neither constructor
copies the configured routing selector or attempts to reconstruct native
metadata from the reduced common Schema. The native Wode field rules,
including optional/empty values and identity-list bounds, are admitted by
the same decoder used for incoming discovery. The metadata argument is an
explicit provider declaration, not proof of authorization or enforcement;
the host is responsible for any actual claims it publishes. The construction
does not perform discovery, connect to a service, or invoke anything.

### Independent Wode response admission

A host with its own transport can compose `schema_request` or
`call_request`, then admit its independently obtained response with
`Discovery.from_response(response)` or `decode_call_response(response)`.
These effect-free codecs are also used by the direct client and stepped
host. The pinned Wode HTTP implementation checks success status before
JSON, maps 204 to null, and returns arbitrary JSON for call responses;
Wood additionally refuses ambiguous object keys in owned service results.
Invalid HTTP status, UTF-8, JSON, native discovery schema and common result
shape remain separate failures. No error body or response header is returned
with an HTTP-status diagnostic, and no retry, discovery, invocation or
permission inference is performed by either codec.

### Portable success response declarations

`wood.service.remote.CallResponse` preserves the success status and the
difference between a JSON value (including explicit null) and HTTP 204
without content. A host can construct `CallResponse.json(status, value)` or
`CallResponse.no_content()`, and obtain a canonical response declaration
with `to_response()`. Unlike the legacy invocation-value projection,
`body()` retains the no-content distinction. `from_response()` admits the
same response rules as the pinned Wode client: status failures precede JSON
parsing and 204 maps to absent content; Wood also rejects ambiguous owned
service result JSON. Publication keeps numeric lexemes and success status
but does not forward host-specific headers or promise raw-byte equivalence.
`decode_call_response()` still returns null for 204 (as before) and now
uses the same admitted response representation. No HTTP publication,
service invocation, retry, credentials or permission inference occurs.

### Explicit requested-context composition

`wood.service.remote.Context.merge(base, per_call)` mirrors the pinned
[Wode mergeServiceCallValue contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/types.ts):
when both requests supply a value for the same field they must agree.
An omitted per-call value does not clear an inherited request; explicit
empty strings and exact whitespace remain distinct from absence. The
typed conflict exposes only the field, never either conflicting value.
This is an explicit, pure composition helper; it does not choose a route,
evaluate provider support, authenticate or verify any requested identity,
or execute a call. Existing request builders take a single selected
context and do not merge automatically.

### Independent selected native tool contract

`Discovery.find_operation(name)` projects one exact named tool from
an already admitted native Wode discovery into a reusable common
`Operation` without requiring a configured service ID. This follows
Wode's native tool map and exact own-key selection in the pinned
[HTTP runtime client](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/createHttpServiceRuntimeClient.ts).
The common full-schema and selected-operation forms share the same
projector. Selection checks the requested tool's common schema
representation and does not assert that every unrelated native tool
can be projected into the stricter common schema. For whole common
service admission, use `to_service_schema`. The native decoder still
checks all known fields and duplicate tool names before selection.
No route selection, network action, invocation or inferred authority
is performed, and the original raw discovery remains available.

### Public registered-type metadata DTO

Registered types may explicitly declare `aliases`, `capabilities`, and
`documentationUrl` alongside their existing public metadata and public
configuration schema. This follows the descriptive fields actually exposed
by pinned Wode's [ServiceProvider interface](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/types.ts)
and [CLI type inspection](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/createCli.ts).
The portable `ServiceType.from_value(value)` admits one complete public
metadata descriptor emitted by `ServiceType.to_value()`. Omitted
metadata stays absent, explicit empty lists remain empty, and list order
and exact strings are retained. Documentation references are opaque text;
no link is followed. The import rejects malformed or ambiguous fields,
unknown envelope keys and invalid public configuration schemas.
Static operation snapshots remain separate. This is not a provider
registry or route resolver: aliases and capabilities never substitute
configured IDs or imply authorization, and no configuration values,
credentials, runtime or network connection are reconstructed.

### Combine independently exported public type snapshots

Wode's [static provider descriptor](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/catalog/createCliCatalog.ts)
includes both public provider metadata and method contracts. Wood keeps
those two exports separate to allow small metadata-only consumers.
A consumer can explicitly join them with
`ServiceType.with_method_descriptions(method_snapshot)` after importing
the public metadata. The exact registered ID must match; declared aliases
are never used as keys. An undeclared method set can acquire a declaration,
including an explicit empty array. Reattachment is accepted only when the
full canonical exported descriptor is identical, not merely a claimed
semantic match. Incompatible or ambiguous method snapshots fail without
discarding metadata or silently replacing contracts. For an intentional
contract revision, import a fresh metadata descriptor and attach the new
snapshot explicitly. No configured instance, provider discovery, network
connection, runtime, permission or authentication boundary is implied.

### Portable instance metadata DTO

The common `wood.service.Instance.to_value()` and
`Instance.from_value(value)` reuse the existing woctl catalog metadata
shape without exposing configured endpoints or option values.
Its identity, type, optional short key, display metadata and read-only
mode reflect the pinned [Wode ServiceInfo contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/catalog/IServiceCatalog.ts).
Wood retains its established `readOnly` serialized spelling rather than
Wode's TypeScript `readonly` spelling; this is a portable Wood metadata
snapshot, not an unchanged Wode wire payload. Required fields, nonblank
IDs/type/keys (using Blood trim), exact optional strings and boolean mode
are checked; unknown envelope fields, null optional values and ambiguous
objects are rejected. A descriptor may be imported even if a registered type
is not visible. Exact ID lookup now refuses duplicates in a caller-supplied
catalog, consistent with Wode's unique ID registration contract; lookup
by optional key remains separate. Neither import nor lookup registers a
service, substitutes identifiers, chooses a route or grants access.

### Portable detailed catalog snapshot

`wood.service.CatalogSnapshot.from_value(value)` admits the complete
public `woctl service list --details` output; the same
`CatalogSnapshot.to_value()` emits its established canonical byte order.
Context, backend and source are opaque provenance, not instructions to
select a local context or connect to an endpoint. The snapshot reuses the
strict public Instance and ServiceType codecs and rejects duplicate instance
IDs, duplicate short keys and duplicate registered type IDs as separately
scoped names, consistent with pinned Wode's
[memory catalog registration contract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/catalog/createMemoryServiceCatalog.ts).
It preserves registered types without instances and instances without a
visible type, and allows a short key to equal another instance's ID.
An ambiguous or unknown public envelope is refused. Static methods remain
a separate optional declaration; actual configuration values, credentials,
transport initialization and authority are never imported.

### Query caller-visible catalog metadata

`woctl service list --query RETRY` filters the existing metadata view;
`--type` may additionally select one exact registered type ID.
`wood.service.Catalog.filter_query` mirrors the fields searched by the pinned
[Wode memory catalog](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/catalog/createMemoryServiceCatalog.ts):
type, title, summary and description, with configured instance ID and
short key searched for instances. Type and instance lists remain independent.
This first portable implementation uses Blood's `std.text.ascii_lower_str`
and trim: ASCII letters compare case-insensitively, non-ASCII text compares
exactly (not ECMAScript full-Unicode lowercasing). It preserves ordering,
does not search private endpoint/configuration data, and performs no runtime
call, type alias resolution, fuzzy scoring or pagination.

### Independent registered-type list

`woctl service type list` displays compact registered-type overviews
without listing configured instances or opening connections. For example,
`woctl service type list --query retry` searches the same public metadata
fields as the catalog query. This reflects Wode's actual
[offline type list](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/createCli.ts),
which reports capabilities, aliases, options availability and method count.
Wood keeps its explicit absence semantics: `hasPublicConfigSchema`
indicates presence even for a false schema, and `declaredMethodCount`
is absent when no method set was declared (zero denotes an explicit empty
set). The compact descriptor never emits schema payloads or method bodies.
Use `service type info` for complete metadata and explicit schema/method
exports. The selected backend's registered types are independent of invalid
or missing instance configuration; lookup does not resolve credentials,
endpoints or grant access. Duplicate returned type IDs or invalid declared
method sets fail closed before an output array is emitted.

### Exact configured-entry inspection

`woctl service get retry` emits one public configured instance metadata
descriptor, the same shape as an item in detailed catalog listing. Use
`service get NAME --key` to select an explicitly configured short key
instead of the instance ID. Wode's actual
[service get command](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/createCli.ts)
uses its catalog key. Wood defaults to instance ID because its existing
IDs-only listing already exposes those IDs, and keeps key selection explicit
rather than substituting identifiers. Missing and ambiguous entries return
a fixed diagnostic, including an ambiguous instance ID selected through an
otherwise unique key. An unregistered type does not hide its visible
instance metadata. This is independent of discovery or invocation:
`service describe NAME` is still the explicit discovery command.
No endpoint/connection settings, configuration values, credentials or
authority are loaded or inferred.

### Read-only declaration view

`woctl service describe NAME --operations --read-only` selects only
operations with a declared read-only summary from the admitted discovery
schema. This supports the read-only discovery view of pinned
[Wode service inspect](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/commands/service-extra.test.ts).
Unlike Wode's human-facing default, Wood's existing `--operations`
continues to list all operation declarations unchanged. The opt-in filter
is compatible with compact output only; conflicting view flags fail
before discovery. Remote discovery performs one GET and no invocation.
An absent remote read-only hint is conservatively omitted. Read-only
metadata is a provider-declared description, not proof of no side effects
or information disclosure, and does not authorize or execute any method.
The shared pure `Schema.read_only_operation_descriptions(mode)` projection
does not perform discovery itself.

### Public configuration sample checking

`woctl service type validate-config TYPE --input '{}'` checks an explicit
JSON sample against a registered type's declared public configuration
schema, using the same bounded, local structural validation as static
operation samples. Use `-` for at most one MiB of stdin; sample values are
not echoed. Missing public schemas are refused before reading stdin.
This follows the separation of public configuration schema and provider
validation in pinned [Wode ServiceOptionsSchema](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/runtime/types.ts).
It validates only the supported JSON Schema subset, not provider-specific
safeParse coercion/defaults, credentials, connectivity or permissions.
It does not load, edit or save actual profile options. The synthetic remote type still declares no public configuration schema.
The built-in retry type now declares the real `wood.retry.Bounds` policy
configuration, distinct from its delay operation input. The schema is
derived from the closed Blood DTO and tightened to both numeric fields'
actual positive u64 range. For example:
`woctl service type validate-config builtin.retry --input '{"initial_ms":10,"maximum_ms":25}'`.
A structural match is not a guarantee of a valid policy: the typed
`decode_retry_config` boundary additionally enforces
`maximum_ms >= initial_ms`. A host may then explicitly select
`Retry.Configured(bounds)` with the local service layer. The shipped
CLI still uses its existing fixed `Retry.Standard` policy; validation
does not change or persist it. No retry scheduling, sleeping, transport,
credential or runtime selection is added by this sample command.

### Explicit typed search capability

`woctl search "portable tools" --service SEARCH_ID --limit 10 --offset 0`
uses an explicitly selected service with the Wode normalized `search`
operation. The initial `wood.service.search` Blood package provides
typed query/limit/offset request construction, a typed result-item
projection, structural admission of known result fields, and a replaceable
local `Engine` service adapter. It preserves the original returned JSON
including supplier extensions in CLI output rather than rebuilding output
from the partial typed projection.

The wire shape is based on pinned
[Wode SearchServiceContract](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/search/SearchServiceContract.ts)
and the [search command](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/apps/woctl/src/services/search.ts).
The initial typed subset requires query, limit and offset, which this CLI
always explicitly sends. Other Wode request flags and provider-specific
schema members are not yet implemented. Query must be nonblank and the
CLI bounds it to 4096 bytes. Limit is positive, offset nonnegative;
both are bounded by the upstream safe-integer contract. The command
takes a quoted query, has no implicit stdin read, does not chain fetch
or invent a default/provider alias, and performs no additional discovery.
A remote profile must match the explicitly supplied service ID through
the existing host admission path. A host may explicitly select the
`wood.service.Runtime.Search(service_id)` layer with its own typed
`Engine`. The shipped local CLI has no default search provider;
testing uses independent offline typed layer and mocked local transport.
No real provider calls, credentials, automatic replay or authorization
inference are introduced. Result projection currently types url, title
and summary; additional documented result fields receive structural
checks and remain in the raw document (score tokens are not converted to
JS numbers).


### Explicit checked service invocation

`woctl service call SERVICE METHOD --checked --input JSON` is opt-in.
Unlike a normal direct call, it discovers the declared operation once
and requires usable input **and** output JSON Schemas. It checks the
input locally before invoking, and checks the result against the same
prepared schema snapshot. The native remote host and browser guest
use the same two-stage session: one GET, then at most one POST. The
existing explicit Wode preflight checks use that same discovery.
Missing output schema, unsupported schemas or invalid input prevent
POST; invalid output is reported after the call (not rolled back).
No permission inference, automatic retries, or schema-ref network
loading. The existing unchecked call remains a direct arbitrary-JSON
operation; use `service validate` when no invocation is desired.

`woctl service call SERVICE METHOD --dry-run --input JSON` requests
the operation's existing Wode `dryRun:true` input mode explicitly.
Object input is required; a conflicting value is rejected instead of
overwritten. A missing member is appended; existing true is preserved.
The remote client applies its established `supportsDryRun:true` discovery
preflight, and a checked call uses the same discovery (one GET then at
most one POST). A local implementation must explicitly declare support.
The flag requests the service's advertised preview behavior, not a proof
of read-only execution, permission, or rollback. Without the flag, the
existing raw input and direct invocation behavior remain unchanged.
