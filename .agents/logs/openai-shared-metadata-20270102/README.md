# Shared OpenAI provider metadata

Pinned official SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- shared/metadata.py 854eb385b117f2cc17ffd8652a36316da7fea64f
- shared_params/metadata.py d2c53f0e71ab4cfcaf5e02cac378ee84502fdc87
- chat/completion_create_params.py aefc159a835aa8a448abc5e17b9a8f3e9bd82b83
- chat/chat_completion.py 9d2956e1315c5350007d2d42559b9c1ad2e9ad08
- responses/response_create_params.py c5beae110eebae3b17a177dcab07b8677a8c22e8
- responses/response.py e8855f143d4fc356b5e09e25486174bb35511041
Sources: https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/ plus filenames.

Both shared request/response Metadata contracts are Dict[str,str].
Canonical root wood.api.openai.Metadata and MetadataEntry promote the
already verified StoredMetadata implementation, preserving ordered
arbitrary string keys and rejecting duplicates/non-string values.
Chat Request/Response, Responses CreateRequest/Response and stored
Chat list/update reuse this exact typed map and its codec. Optional
body fields preserve missing/null/empty; required nullable stored update
semantics unchanged. Legacy raw wrappers remain available, so old
nonconforming metadata objects can be forwarded there; typed bodies now
reject malformed known map values. No provider calls or behavior.

**Integration deletion:** pkg/api/openai/chat/stored_metadata.blood
is moved to pkg/api/openai/metadata_map.blood; remove old source so no
duplicated public definitions persist. Existing known source references
were updated. Chat coverage ledger has two evidence marker replacements
for the previously implemented shared_params Metadata site (not new
coverage); proposal includes exact replacements. Conditional new coverage
Chat 3 sites, Responses 2 sites, deliberately not double counting shared
request/response metadata aliases across family inventories. Generator
template is canonical and targeted deterministic --check passes.
Blood compiler/native/WASM proof pending.

Verified exact main fab74d0 (tree dc4c609b), 5 frozen dependencies,
scoped/full workspace check pass, lint zero, uncached native 187/187,
generator all-target --check pass, Python tests 8/8, existing codec-gen
native regression 1/1. Freestanding wasm32-unknown-unknown actual
Wasmtime invoke returned 1, zero imports, 995659 bytes (gzip 291238),
SHA256 b15a8c3f0ccd0f5310b2c9ec0bf3464d9492b1dda5cc7c7007cbb7913db9f703.
Actual merged Chat ledger 3 new sites/6 dims and 2 marker replacements
passed against 823 canonical targets; Responses 2 new sites/4 dims passed
against 8695. New source is metadata_map.blood, existing provider registry
metadata.blood was restored unchanged after compiler detected the initial
early source filename collision. Latest overlay contains no replacement
for registry metadata.blood. Delete only old chat/stored_metadata.blood.
Source snapshot stable from final native through WASM.
