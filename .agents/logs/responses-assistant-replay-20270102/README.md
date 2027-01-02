# Typed Responses assistant replay and Create item reference

Source candidate. Official pinned Python SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_input_item_param.py blob f110a49a553ee62fdea1dde9c1ee21f82ed6544d.
- response_output_message_param.py blob e0ff8da2a88711a5d11266e679c70b72b0c6b51b.
- response_input_message_item.py blob 5f670a04bf53d3f5044daea13f8b269db695d721.

Create InputItem now shares the ContextItemReference DTO previously available
for Count and Compact; explicit tag or unambiguous absent/null discriminator
with id. Known reference fields validated, unknown preserved. No identifier
lookup, retrieval, access, resolution or actual remote operations. Typed
MessagePhase open enum and existing ItemStatus reused in InputMessage and
OutputMessage; old string field construction of phase/status deliberately
migrated in three repository fixtures. Tolerant decode still preserves
future string labels and optional null/missing. OutputMessage.to_input_message
directly maps supplied assistant output fields to native replay shape without
serializing/parsing, retaining complete typed content, phase, status, IDs,
unknown extension values, refusal text as inert supplied data. Strict shape
projection fails on non-assistant, required missing/null ID/status, sparse
text annotations or incompatible null logprobs, and an opaque output tag
that conflicts with a known input-only variant. No synthesis, recovery,
interpretation, steering, retry, autonomous continuation or tool execution.
Unknown future phase/status retained. Fixture external consumer explicitly
constructs historical assistant message, inert item reference and fixed
user follow-up, verifies exact prepared declaration and fixed mock response
usage. No real credentials, sockets or provider actions.

Coverage proposal uses actual canonical target IDs and source markers,
conditional until compiler verification. Prior typed output text/refusal
union sites are unchanged. Root handles ledger integration after scoped
uncached Native, full check and freestanding portable probe.

## Actual scoped verification

Exact main39a87e8290d2ca604e54fa26fbe88c8887df5fe1 tree
99d08a854a2c7f480d31477863b5e18860f4c045 isolated; frozen5 deps,
Blood0.0.30 max1. Scoped OpenAI + operations + new external importer and
existing output-text probe check PASS, lint0, full workspace check PASS.
Native uncached 216/216. No source correction necessary. Actual
freestanding Wasmtime exported probe=1, import count0 raw629547 gzip203130
SHA256 91e2b22ddada021b9410e6eadc7bd75fee433cf87fb04148f8f5d9179193dfc1.
Blood source snapshot preserved during Native/WASM. All-target codec renderer
--check and Python unit tests8/8 passed; no generated fields were modified
directly (CreateRequest still uses existing Input binding). Actual merged
coverage checker against 8695 canonical sites passed21 unique new sites,
42 formerly unassessed dimensions. No extra coverage for raw opaque tags.
