# ADR 0009: Portable woctl application and native service layers

Status: accepted initial vertical slice; async host and network transports remain follow-up work.

## Context and source review

Wode's apps/woctl, packages/wener-common/src/cli and packages/common/src/context
provide behavior: typed flags, app-wide context, service discovery and execution.
Wode service runtime contract/definition/dispatch and HTTP client were inspected
at revisions 52f5cf44 and 5d8bc810 (HTTP client blob
9018832aaf95261e75e839d0cce85f6645e2e273). Wener notes at master tree
9f00b184, notes/dev/design/service/catalog/{README.md,IServiceCatalog.d.ts},
distinguish registration of types, configured IDs, service metadata and
authorized invocation. They do not require a runtime container or remote list
endpoint. Blood v0.0.30 (compiler b47e811c/store 0a10e4f8) actual cli, Env, Stdio,
io, native effect and FFI guides were checked. Their standard library obviates
a bespoke flag parser and global service container.

## Decision

Use standard cli.Command/Usage and native typed service/layer/needs/provide.
The thin wood.cli.parse layer injects owned argv and EnvMap before the standard
required/env validation. wood.cli.io supplies a narrow capability-free
read/write effect not bound to native std.sys.Stdio, with bounded capture and
a stdio adapter at the app edge. Profiles are pure data and explicit storage.
Service operation metadata derives schema from typed codecs; a separate
Runtime is an explicit dynamic invocation boundary. Host-owned catalog data
does not grant authority. Provider-native discovery and requests are separate
from the service Runtime projection; direct wood.req transport injection and
optional convenience layers, not mandatory wrappers.

Keep reusable packages in pkg and internal common.woctl as composition logic.
Existing wood.cli application name is unchanged; woctl is wood.app.woctl.
Native + freestanding browser hosts compile the same command flow. For now
browser execution is buffered; no claims of async import suspension. Prefer
small explicit bounded session state machines to inventing a process runtime.

## Alternatives and limitations

Reimplementing Wode's JavaScript parser would lose Blood's derive and typed
usage checks; not chosen. Ambient std.sys.Env/Stdio inside portable command
libraries couples authority to process host, avoided by explicit layers.
Native std.sys.Stdio helpers and no-SIGPIPE writes still used.
Compiler requires a typed direct helper call for a layer initializer; explicit
Result inside Shared.with_mutex forwards domain errors without relying on
unsupported effect inference. The VM refuses some host-labelled tests even
when an explicit layer replaces host services; native and real freestanding
tests are the acceptance criterion. No full JSON Schema validation, no
authorization implementation, no live network nor automatic replay, and no
concurrent configuration CAS. See docs/woctl.md for measured scope and next gates.
