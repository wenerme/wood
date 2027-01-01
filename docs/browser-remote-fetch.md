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

The Node host tests use a compiled guest and an injected Fetch (no external calls), and raw ABI tests assert invalid/stale IDs, overflow, cancellation and close behavior directly. The Chromium acceptance gate serves the compiled guest and a dynamic offline Wode fixture on the same literal loopback origin; it verifies discovery/call without rebuilding, redirects not followed, bounded responses and in-flight cancellation at server admission. Do not claim browser acceptance from the Node tests alone.

The initial asynchronous mode admits configured `service describe NAME` and
`service call NAME METHOD --input JSON` only. `--input -` is rejected before
issuing requests because this host does not yet receive a bounded stdin
snapshot. The existing buffered local ABI supports stdin. The capability-free
session supports typed preflight context; browser invocation currently supplies
empty context, while dryRun input triggers fresh discovery. Remote results are
buffered JSON, not live SSE or binary service streaming. Validated locally with
Blood 0.0.30, 141/141 native tests, 17/17 Node tests against the compiled
zero-import WASM, and eight Wasmtime builds/host checks. Real Chromium runs
only in the separate CI gate.
