# ADR 0003: Foundation and schema-first external contracts

Status: Accepted, 2027-01-01; implementation strategy superseded in part by [ADR 0011](0011-schema-first-public-dtos.md). The early raw-wire foundation remains supported.

## Context

Wood should be a long-lived foundation, not only a collection of applications. Wode establishes real reuse cases for API metadata, provider-native wire contracts, capability contracts and later adapters. Waiting for multiple Wood applications would duplicate already established external contracts. Conversely, a catch-all Common package or generic runtime framework would force abstractions before their semantics exist.

## Decision

Build cohesive capability-free domain packages early when external contracts and reuse are established. Start with wood_api and wood_openai. Preserve Wode's useful identifiers and distinguish protocol, family, provider, model, capability and service. Native schemas hold authoritative raw JSON with typed views, preserve open extensions and absent/null/value distinctions, use strict syntax and validate meaningful known fields. Avoid general-purpose JSON wrappers until a second domain proves demand; use std.json.Value and std.FieldPatch. Keep transport, normalized IR, adapters, clients, routing and agent runtime separate. Cross-protocol conversion is explicitly unavailable until adapters can report loss; never silently coerce.

Verify with sibling Blood tests, Native + WASI execution, independent fixture checks and optional immutable Wode differential checks. Record intentional compatibility differences. See docs/protocols.md for scope and backlog.

## Consequences

The first foundation is valuable without a provider client or application dependency. Validation is deliberately representative rather than exhaustive. A raw DOM plus typed views costs validation work but avoids lossy derived codecs. External protocol evolution requires coverage updates, not closed enum assumptions. Do not introduce empty packages or generic frameworks in anticipation of later layers.
