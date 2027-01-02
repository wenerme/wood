# 0015 — Capability Completion

Status: accepted (2027-01-02).

## Context

Schema First, Grammar First, Service First and Library First created useful
independent foundations. Isolated DTOs, lexical prototypes and smoke exports
do not by themselves establish a usable end-to-end capability. The next
phase emphasizes integration, sustainable verification, developer feedback
and documentation of actual present behavior.

## Decision

A substantial capability is complete for a declared scope when it is
discoverable, callable, composable, verifiable and maintainable. Choose
applicable dimensions rather than imposing identical gates on all code:

- A stable, independently importable public contract and a real consumer.
- A practical developer or product entry point when relevant (Woody and
  woctl remain separate).
- Independently expected reference behavior, native tests, meaningful
  failure/resource controls and explicit unsupported cases.
- Native/WASM and host tests where the capability is claimed portable.
- Reproducible generation, documentation, and measurements where performance
  affects users; separate syntax, recognition, typed construction and
  evaluation workloads.
- A feedback loop from change through actual invocation and verification.

An opt-in generated frontend can coexist with legacy behavior until
differential evidence justifies migration. A declarative verification
registry is appropriate if it preserves exact build/export/result coverage,
selection, failure behavior and clean bootstrap. Do not create a second
package manager, large build system or speculative platform. The pinned
Blood toolchain remains authoritative.

## Consequences

Roadmap tracks C0–C5 coordinate integration with the existing P0–P2 protocol
and grammar milestones. CI outcomes, skipped jobs, current limitations and
historical measurements are distinct. Update current usage guides rather
than accumulating contradictory implementation diary entries; retain prior
decisions/results in ADRs, reference receipts and development logs.
