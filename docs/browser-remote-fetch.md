# Browser asynchronous remote CLI

The optional freestanding browser remote host is separate from the original buffered local/config and streaming-cat ABIs. Blood parses command/options and owns the selected context, declarative Wode operation, discovery/preflight, response decoding and CLI output. JavaScript does not parse commands or assemble service requests.

```js
import {loadWoodCliRemote} from './examples/woctl-browser/remote-host.mjs';
const endpoint = 'http://127.0.0.1:43210';
const cli = await loadWoodCliRemote(wasm, {endpoint});
const config = {
  current_context: 'remote', defaults: [],
  profiles: [{name: 'remote', entries: [
    {key: 'backend', value: 'remote'},
    {key: 'remote_url', value: endpoint},
    {key: 'remote_service', value: 'demo'},
  ]}],
};
const result = await cli.run(['service', 'describe', 'demo'], {config});
```

The host accepts only an explicit literal loopback HTTP endpoint with port; every guest declaration must match this independently approved origin. This milestone supports the same configured remote service and loopback restriction as native woctl. Browser networking still obeys browser-origin/CORS policy; the offline browser acceptance fixture uses its own same-origin localhost server. Production DNS/HTTPS endpoint configuration is not enabled here.

Fetch uses `redirect:'error'`, `credentials:'omit'`, `cache:'no-store'`, and no referrer or automatic driver retries. Authorization is an optional, explicitly injected host-only string, never a configuration field or guest environment argument. The host validates the declaration scope and the current Wode operation/header allowlist before sending any request. No ambient credentials or persistent profile writes occur in this host.

Each invocation uses a fresh zero-import Wasm instance and an explicit handle. ABI steps are `remote_start`, `remote_next` (issue exactly one owned declaration with monotonically increasing request ID), `remote_resume` (matching ID consumed once), `remote_finish` (terminal output only), `remote_cancel` and `remote_close`. An invocation can issue one ordinary request, or a GET discovery preflight followed by a POST. The driver never retries an issued ID and closes the session on failure; stale or duplicate responses cannot resume later invocations. A status of zero with an empty body represents transport failure, not an invented HTTP status.

Request and configured output allocations are bounded at 1 MiB. Response handling checks declared lengths where present and reads decoded chunks into one bounded buffer, enforcing the actual byte budget independently of header values. Error response bodies are discarded rather than exposed. A total invocation deadline defaults to 5 seconds; caller AbortSignal or deadline aborts Fetch/stream consumption and retires the guest. Late asynchronous responses are discarded rather than resumed. Output overflow after a POST is not replayed. This is at-most-once issuance by this driver and guest, **not** an exactly-once guarantee at the remote server: after a disconnect, timeout, or cancellation, a POST may already have executed remotely.

The Node host tests use a compiled guest and an injected Fetch (no external calls), and raw ABI tests assert invalid/stale IDs, overflow, cancellation and close behavior directly. The Chromium acceptance gate serves the compiled guest and a dynamic offline Wode fixture on the same literal loopback origin; it verifies discovery/call without rebuilding, redirects not followed, bounded responses and in-flight cancellation at server admission. [Actions 53158807757](https://github.com/wenerme/wood/actions/runs/53158807757) on main decb4d0 ran and passed the actual Ubuntu Chromium remote and stream acceptance; macOS ran Native and WASM only. This is same-origin loopback, not production HTTPS or cross-origin acceptance. Do not claim browser acceptance from the Node tests alone.

The same guest-owned `service describe NAME --method METHOD [--schema input|output]`
projection is supported. The CLI records the presentation choice beside the
stepped remote session, not in the Wode HTTP protocol; one GET returns the
normal service description, then Blood emits only the chosen operation/schema.
There is no POST, automatic execution, discovery-based permission grant, or
JavaScript JSON Schema extraction. Invalid selector combinations are refused at
admission before Fetch. A missing operation/output schema is a normal usage exit
2 after discovery, just like native woctl. The unchanged raw ABI can retry
copying a terminal result into a larger output buffer without repeating GET.

Explicit `service validate NAME METHOD --input JSON` (or raw `--input -`)
uses that same guest-owned discovery Session. It snapshots input in guest
memory, issues precisely one schema GET with no input body, then validates
the discovered operation's input schema locally in Blood; no POST, dry-run,
authorization inference or service implementation is involved. Native and
programmatic WASM hosts share structured validation success and diagnostic
presentation. Invalid input fails guest admission before any Fetch, with the
established `unsupported-command` ABI status. A schema mismatch exits 2;
unsupported/invalid schemas or a validation budget exhaustion exit 1.
See [CLI validation](woctl.md) for JSON diagnostic fields and limits.

The asynchronous mode admits configured `service describe NAME` and
`service call NAME METHOD --input JSON`. Programmatic hosts can also supply
one buffered raw stdin document: `cli.run(['service', 'call', 'demo', method,
'--input', '-'], {config, stdin: new TextEncoder().encode(jsonText)})`. The
additive `wood_cli_browser_remote_start_with_stdin` export receives the raw
buffer separately from the unchanged legacy request envelope; original
`remote_start` callers continue to work and reject `--input -` without stdin.
The host snapshots a `Uint8Array` of at most 1 MiB. Blood alone parses and
validates the document (including duplicate keys and strict Unicode), before
creating a request or even dryRun preflight. Inline input ignores stdin; the
standard declaration and body limits still apply. Old guests without the new
export report `stdin-not-supported` when the option is supplied. The capability-free
session supports typed preflight context; browser invocation currently supplies
empty context, while dryRun input triggers fresh discovery. Remote results are
buffered JSON, not live SSE or binary service streaming. Validated locally with
Blood 0.0.30 at the original remote baseline, 141/141 native tests, 17/17 Node tests against the compiled
zero-import WASM, and eight Wasmtime builds/host checks. The real Chromium gate ran separately and passed for this baseline; later UI changes require their own CI result.

## Browser demo controls

Open `examples/woctl-browser/index.html` from a local HTTP server and select
the compiled `target/woctl-browser.wasm`. The default mode is **Buffered local**;
a remote-looking profile or command never silently switches the execution host.

For the offline Wode fixture, select **Remote loopback fixture**, enter the
explicit approved `http://127.0.0.1:<port>` endpoint and service ID, and use
**Use fixture profile** to fill a transient configuration snapshot. If serving
the page from that fixture, **Use page origin** copies its literal loopback
origin. **Prepare describe** and **Prepare call** populate the editable argv
JSON; they do not send a request and they do not parse or authorize commands.
Only **Run** starts execution, using Blood's parser, selected profile and
declarative remote operation. A separately hosted local fixture must permit
the browser origin's CORS requests. The static file server alone is not a
remote service implementation.

This demo has no credential input and does not read or write persisted
configuration in remote mode. Local profile persistence remains explicit and
metadata-only. The demo intentionally retains inline remote input only; it does not forward incidental stdin-editor contents. Programmatic remote hosts may explicitly supply stdin as above. **Cancel** aborts an active
async invocation; replacing the WASM module also retires pending output.
Neither action implies that a POST already admitted by the server was undone.

**Streaming cat** selects the existing incremental stdin ABI. The demo's
textarea is bounded to 1 MiB and delivered in at most 16 KiB chunks; the
display decodes across UTF-8 chunk boundaries. This is a finite text producer,
not an interactive terminal. Buffered local remains available for all its
existing commands and config operations.
