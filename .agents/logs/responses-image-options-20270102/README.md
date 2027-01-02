# Shared native Responses image context option DTOs

Pinned official SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_create_params.py c5beae110eebae3b17a177dcab07b8677a8c22e8
- response.py e8855f143d4fc356b5e09e25486174bb35511041
- response_compact_params.py 1ce4f90464f27e13c853f971152e2aa7789eeb58
- compacted_response.py ccd18fe22989a98d57817a79825a4b87ebbf5a5d
Sources https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/ plus filenames.

The pinned request Image shapes are identical across Create and Compact.
The effective returned Image shapes likewise match between native Response
and CompactedResponse but differ from request: response mode is required,
known enabled/disabled only; request mode optional, known auto/enabled/disabled.
Promoted CompactImageOptions/CompactEffectiveImage (and enum names) to
shared ImageOptions/EffectiveImageOptions with one codec per direction,
migrating existing compact source. No parallel representations or action
conversion. Unknown future modes stay open, including auto received as
unknown response mode. Missing/null request fields are preserved; opt-in
shape check disallows explicit null known mode. Effective response requires
actual string mode when image object present. No media generation,
compression, file loading, rendering or provider action.
CreateRequest canonical generator template changed, deterministic --check passes.

Audit includes 4 site-specific old marker replacements for the already
implemented two compact image fields. **Do not replace the generic marker
compact_config.blood#pub struct Compact globally**, because four other
dimensions for PromptCacheOptions legitimately still use it. Use precise
site + dimension + old marker replacements from migrated_evidence_entries.
New coverage is conditional; four route schemas explicitly constructed/read.

Verified exact main af966b99 (tree 630240a0), 5 frozen dependencies,
scoped/full workspace check pass, lint zero, uncached native 193/193,
generator all-target --check pass, Python tests 8/8, existing native
codec-gen probe 1/1. Actual freestanding Wasmtime invoke returned 1,
zero imports, 918077 bytes (gzip 259104), SHA256
8f2aec66cf015ec94eb02e463c479f37f47a57ab60999b4b5972db2b3c743b84.
Actual merged ledger passes 18 new SDK sites/36 dimensions and exactly
4 site-specific old marker replacements against 8695 canonical targets.
Test-only needless mode clone removed; latest overlay includes correction
and all source hashes stable from final native through WASM.
