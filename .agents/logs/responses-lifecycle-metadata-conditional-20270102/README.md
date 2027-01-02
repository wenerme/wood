# Native Responses lifecycle status/details

Pinned official Python SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_status.py blob 4878564530a7c02ae566eb839957b3774a140403
  https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/response_status.py
- response.py blob e8855f143d4fc356b5e09e25486174bb35511041
  https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/response.py

Response.status and Response.incomplete_details become canonical native DTOs
rather than strings/JSON objects, with open enums and exact unknown extension
preservation. Missing/null/value distinction preserved. Item status and event
kind are separate; lifecycle event does not rewrite the received response
status or infer reasons. No retry, steering, policy, continuation, network, or
provider action. Error metadata and legacy raw wrapper remain unchanged.
Source migration: typed Response.status string comparisons/assignment now use
variants or ResponseStatus.from_wire, and incomplete_details accepts typed
IncompleteDetails (from_value for existing DOM). Four known direct response
status call sites/tests have been migrated. Full workspace check is required
before integration. Legacy normalized adapter has its own independent raw
status contract and is unchanged.
Coverage proposal is conditional pending compiler/native/freestanding proof.

Verified exact main 86edb217 (tree be7af56e), 5 frozen dependencies,
scoped/full workspace check pass including dependent typed operations,
lint zero, uncached native 189/189 across OpenAI, operations, old typed
consumer and new external probe. Freestanding wasm32-unknown-unknown
actual Wasmtime invoke returned 1, zero imports, 792672 bytes (gzip 229038),
sha256 8cb5f2be46262cb57a4ebe7337466589cc2a2362ce24ad3539ddbe3d4f3a4a25.
Actual merged ledger passed 16 sites / 32 dimensions (30 unassessed, 2 partial)
against 8695 canonical targets. Test-only corrections before final proof:
status.clone() for ownership, remove needless reason clone. Source snapshot
verified stable between final native and WASM.
