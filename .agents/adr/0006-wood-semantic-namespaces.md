# ADR 0006: Semantic root and package boundaries

Status: Accepted, 2027-01-01; supersedes ADR 0004's public naming where conflicting.

Decision: root wood denotes project identity, not a public utility container. Use semantic wood.retry, wood.api.schema, wood.api.<family>, wood.sse and wood.ai namespaces; CLI is wood.cli, executable remains wood. Move retry from physical core, generic SSE from api/sse and schema contracts to api/schema; preserve wire IDs, CLI outputs, fixture data and FFI export. Model/service metadata lives above schema in wood.ai. Prefer qualified concise names (Policy, Bounds, Type, Definition, Endpoint, Registry, Capability, Provider). No speculative core/common/utils/fnd containers.

Verified compiler 0.0.30: local workspace aggregation supports explicit multiple namespaces in one package and nested members, but fetched dependency namespace prefix enforcement makes a manifest name matching its intended namespace the safest publishable boundary. Local mismatch alone is insufficient proof of downstream compatibility. Use independent packages until a cohesive aggregation is demonstrated. Public namespace and visibility require explicit declarations; direct dependency grants are required. See docs/packages.md for verified outcomes and target graph.

Dependency/portability separation is unchanged: portable packages caps []; app/host/FFI composition explicit. No boilerplate package per endpoint, no dependency introduced solely to fill a target tree.
