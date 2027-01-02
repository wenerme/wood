# Native Responses request controls

Pinned official Python SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/response_create_params.py
blob c5beae110eebae3b17a177dcab07b8677a8c22e8. BackgroundOptions:
optional completion_window (soonest/2h/8h), optional non-null
continuation_id. ContextManagement: required string type (only compaction
currently documented), nullable optional integer compact_threshold.

Canonical generator template changed, generated artifact deterministically
regenerated and targeted --check passes. No Blood compiler in source phase.
BackgroundOptions typed request body retains missing/null/open values; opt-in
strict param shape checks non-null fields only. ContextManagement signed i64
matches SDK's signed integer representation within Blood bounds; it does not
impose speculative threshold restrictions. Known malformed fields fail
structural decode, unknown extensions survive. Old raw values migrate via
BackgroundOptions.from_value and ContextManagement.from_value; source search
finds no external assignment needing migration. No actual scheduling,
priority, history loading or compaction, provider calls, or policy behavior.
Coverage conditional pending full workspace, native and freestanding proof,
including generated codec regression.

Verified exact candidate ba1ad9a6 (tree 16dd6138) from read-only root staged
index copy and exact isolated git write-tree match. 5 frozen dependencies,
scoped/full workspace check pass, lint zero, uncached native 183/183.
All-target generator --check pass, Python generator tests 8/8, existing
codec-gen native regression probe 1/1 copied into isolated workspace after
source snapshot validation. Freestanding wasm32-unknown-unknown actual
Wasmtime invoke returned 1, zero imports, 747455 bytes (gzip 222082), sha256
b376807f2dd540155565181c2958376c5289dc093724db5c0ece61c8fe38afb2.
Actual merged ledger passed 11 sites / 22 previously unassessed dimensions
against 8695 canonical targets. No source corrections; source snapshot
verified stable from final native through WASM.
