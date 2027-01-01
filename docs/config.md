# Configuration and named contexts

`wood.config` (`pkg/config`) is a capability-free text-source resolver and a host storage contract. It has no dependency on CLI parsing, OS environment, network, filesystem, browser APIs or provider clients. Callers choose their own command and configuration schema; this package does not invent a universal dynamic service registry.

A `Document` contains shared defaults, a current context name and named profiles with explicit key/value entries. `Document.new()` supplies the empty local profile. Context names and keys use Wode's ASCII identifier grammar `[A-Za-z0-9][A-Za-z0-9_.-]*`; identifiers do not imply file paths or environment variable names. Entries in each scope and profile names must be unique.

- Select a context via `Document.select(Selection{flag,environment})`: an explicit flag wins over the host-provided environment value, then the document's current context. A supplied empty context name, an unknown profile, a duplicate or an invalid document is rejected, never silently replaced by local.
- Resolve a field via `SelectedContext.resolve(key,flag,environment)`: flag > environment > selected profile > defaults. `Option.None` is missing, `Some("")` is an explicit override. A resolved value includes the source; no value is `.None`.
- Resolution does not persist state. Use `Document.with_context(name)` to return a new validated snapshot; persistence remains an explicit, independent action.
- `Store` is a Blood service with load and save. The host provides a layer; wrappers `load`, `save`, and `load_selected` validate snapshots and propagate errors. Store implementations control persistence format, atomic replacement, conflict detection and access permissions. This package provides no filesystem or browser storage adapter; native woctl composes a bounded JSON file adapter, and its browser example uses readonly local when no snapshot is supplied, or a fresh invocation-local staged Store with explicit JSON configuration. Host persistence is never implicit; no transactional compare-and-swap guarantee.
- Configuration values may be sensitive: no generic Show/logging of configuration values is provided; the explicit JSON codec serializes the document only when a host chooses persistence. Errors do not embed values. Credentials belong to separate host-managed inputs and must not be implicitly persisted by command resolution. Environment lookup, dereferencing secrets, type conversion and caller-specific schema validation are explicit work at the caller/host boundary.

Wode references inspected: `packages/common/src/context/CliConfig.ts` (blob `547625d7`), `CliConfigLayer.ts` (`2f69ed87`), `apps/woctl/src/core.ts` (`12048061`), and `packages/wener-common/src/service/config/ServiceConfig.ts` (`3c9aede7`). Wode has local contexts, root/context overlays and replaceable host stores. Wood preserves these semantics with explicit typed data and native effects; this is not a compatibility parser for Wode YAML, its service/object schemas or its Node storage implementation.

Tests cover source precedence and provenance, absent and empty values, named context selection, explicit snapshot switching, duplicate and invalid name rejection, no fallback on unknown context, validation before saving, replacement of host layers and propagated persistence errors. Configuration logic is portable; native and freestanding WASM builds must be validated with the pinned toolchain.

Initial validation: Blood 0.0.30 (#b47e811c), Clang 19.1.7 (Linux x86_64) and Wasmtime 52.0.1. `blood check --all-errors` passed, `blood lint` returned no findings, and both native and VM test engines passed seven tests. The freestanding `wood_config_smoke` was built and invoked successfully (return 1).

## Browser profiles

Both native file and browser snapshots use the shared capability-free `Document.decode_json` / `Document.decode_json_bytes` structural decoder. Unknown or duplicate object keys, missing fields, wrong types and malformed UTF-8 are refused before a typed rewrite can silently discard data. Semantic profile validation remains separate. Existing unrecognized documents are not migrated automatically.

The buffered browser host accepts an explicit `config` value (a document object or the raw JSON string). The guest validates the raw JSON against the same document contract and rejects malformed JSON, duplicate or unrecognized JSON members, duplicate profiles/keys and unknown current context; no writes occur during selection. The old ABI still serves readonly local when no config is supplied.

The optional `configStore` has explicit synchronous `load()` and `save(document)` operations. An absent store entry starts local; a corrupt existing entry fails closed. `context use NAME` stages a write through the same Blood Store service. The browser applies it only after exit 0, all output budgets fit, guest allocations have been freed and the cancellation signal is clear. A host without a store receives `configUpdate` and chooses whether to retain it.

The example's `createBrowserConfigStore` stores only non-secret profile metadata in the caller-selected browser Storage: current context, identifier names (max 128 characters), and optional `backend` values `local`, `remote`, or the explicit empty override. Unknown fields and arbitrary config entries are rejected for persistence, not silently dropped. Env and stdin are never included. A supplied in-memory config may use any valid entry; injecting a credential into a profile name is not supported and must never be done. Browser-origin storage is not a secret store. The UI requires an explicit opt-in to localStorage; the store is last-writer-wins across tabs, not transactional CAS. Host storage errors report failure; they do not claim a successful switch. Blocking synchronous WASM cannot be preempted by a browser event; a pre-aborted signal or signal observed before commit suppresses persistence.

Browser snapshot validation on Linux: pinned Blood 0.0.30 frozen check/lint and native build passed; freestanding module exports both buffered ABI versions with no imports. Five Node WebAssembly host test cases passed, including explicit native file vs guest status/stdout/stderr and save parity, persistence failure/overflow/cancel/no-write checks, and metadata-only storage. The real Chromium page reload test passed on [run 53155627615](https://github.com/wenerme/wood/actions/runs/53155627615), before the shared decoder refactor.

## Named context lifecycle

`Document.create_context(name)` appends an empty named profile, preserving the
current selection, defaults and all other settings. `Document.remove_context(name)`
removes a known non-current profile; both return new snapshots and validate
existing configuration first. The portable `woctl context create NAME` and
`context remove NAME` commands use the existing Store service to commit these
explicit edits, while `context use NAME` controls the persistent selection.
An ephemeral flag/environment context never changes this deletion guard.

This adopts Wode's named-context creation and removal semantics, not Wode's
physical per-context filesystem overlay mechanism. Native Wood uses a single
explicit JSON document with atomic writes; the browser uses staged metadata-only
configuration and persists it only through an opt-in Storage adapter after a
successful guest result. Failed/overflowed commands do not write configuration.
No cross-process/browser-tab compare-and-swap guarantee is introduced.

## Selected-profile settings

`Document.edit_profile(name,key,EntryEdit.Set{value})` and `EntryEdit.Unset`
return a validated new snapshot plus a `changed` indicator. Replacements retain
entry order, additions append, removals preserve unrelated fields, and no-op
edits need no save. The shared defaults and persistent selection never change.
The generic package does not apply application-specific credential policy.

woctl exposes only three nonsecret product settings: `backend`, `remote_url`,
and `remote_service`. Select the target context using `--context` >
`WOCTL_CONTEXT` > current. `context get KEY` emits JSON with `context`, `key`,
`present` and, if present, `source` (`environment`/`profile`/`default`) and
`value`. `WOCTL_BACKEND` wins during effective resolution; endpoint and
service currently resolve profile over defaults, without ambient env overrides.
`context set KEY VALUE` writes only the selected profile; `context unset KEY`
removes the local override and reveals the inherited value, if any. Success
emits only context/key/changed metadata. Explicit `""` masks an inherited
value and is distinct from absence. An empty resolved backend/endpoint/id
is intentionally unusable by service execution until configured again.

The CLI rejects unknown setting keys and unsafe values without displaying
request data. Only local/remote backend, literal `http://127.0.0.1:<port>`
endpoint (no credentials, arbitrary host, path or query), valid service
identifier, or empty overrides are accepted. Even an existing hand-edited
invalid value is not displayed. These operations never invoke a service.
Use explicit host-managed authorization for credentials.

The native JSON store can retain these safe settings via the same atomic
replacement as context lifecycle commands. A browser caller with an explicit
snapshot receives a staged `configUpdate` for all three keys. The optional
metadata-only localStorage adapter remains narrower: it permits backend
(including empty) but refuses endpoint and service settings, rather than
silently persisting broader configuration. No cross-tab or process CAS.
Wode's actual `context show` redacts merged credentials and its `service`
commands edit richer service records; this focused CLI does not claim Wode
config format parity or implement arbitrary setting access.


Context lifecycle commands (`list`, `create NAME`, `remove NAME`, `use NAME`)
operate on the complete validated configuration, independent of transient
`--context` or `WOCTL_CONTEXT`. This allows recovering a removed or stale
override. `current/get/set/unset` and runtime commands still resolve the
effective profile and reject unknown overrides; no silent fallback occurs.
`use` changes persisted current context, not the caller's shell environment.
