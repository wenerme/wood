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
