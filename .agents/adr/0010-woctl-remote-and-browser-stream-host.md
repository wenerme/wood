# ADR 0010: Native HTTP boundary and explicit browser sessions

Status: accepted representative narrow implementations; general async browser
networking and audited TLS remain follow-up.

## Facts and decisions

- Blood 0.0.30 ships the official http.Client, ClientRequest and
  ClientFetch, which buffers a bounded response and uses no redirects by
  default in the unwrapped fetch layer. Reuse that service rather than
  write HTTP or duplicate its transport. Optional wood.req.http depends
  on official http, and the native app explicitly composes literal lookup,
  ClientFetch and tls.Disabled. The official package requires Clock, Fs,
  Net, Process, Random and Scheduler capability grants, with locked
  html/http/schedule/tls/tls.io (revision c28f09053cb2fdabfd3bd6ee6aa8222ad3614309).
  Keep these outside the portable dependency graph; the boundary check
  enforces that property even across test edges. No FFI/system crypto
  claims or unaudited production TLS. The initial CLI admits literal
  IPv4 loopback HTTP endpoints only, with exact configured service ID and
  host-provided authorization redacted from the CLI env. No auto-redirect
  or retry, fixed positive timeout and hard response bound.
- The root config selection snapshot controls service runtime choice.
  A failed selection is rendered once and does not silently execute a local
  backend. The shared typed/dynamic Runtime and command definitions remain
  unchanged in responsibility. The compiled binary can describe/call methods
  added by the server later.
- The same compiler's blood-web request-ID step/resume approach is useful
  precedent but its ordinary browser fetch buffers a whole response. It is
  not adopted as an HTTP transport. No ordinary Promise import suspends
  Wasm; JSPI remains an unproven optional experiment.
- Instead, a small native CatSession state transition is reused by the
  native CLI loop and four explicit browser guest-owned handle exports.
  The host has two bounded 16KiB transfer buffers and waits for sink demand
  before a new read; no JS command parser, no data queue in CatSession.
  Session lifecycle is affine and cancel/close rejects late or stale steps.
  Fresh Wasm instances isolate run lifetimes; synchronous execution cannot
  be preempted or retract already delivered output.
- Browser persistence uses a separate compatible buffered configuration ABI,
  a validated explicit snapshot and staged Store write. Host commits only
  success with complete output and no observed cancellation; the optional
  browser Storage adapter accepts non-secret profile names and backend
  identifiers only, not arbitrary profile values or environment. Storage
  policy is an example host adapter, not a domain limitation imposed on
  wood.config.

## Verification policy

The old main 6c413daa actual Actions run 53152775755 passed Ubuntu/macOS
and Linux real Chromium buffered execution; that did not prove pre-EOF
browser output. Independently validate the new native loopback test, native
and browser binary streaming with A held before B/EOF, stalled consumer
backpressure, cancellation and late-event isolation, and real storage reload
with actual compiled Wasm. Distinguish Node WebAssembly host parity from
Chromium execution. Do not generalize the current cat-only session into
all commands or claim production remote TLS/browser Fetch has been delivered.
