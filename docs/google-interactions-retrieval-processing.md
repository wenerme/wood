# Interactions retrieval and processing observation metadata

Provider-native inert data contracts for server-reported retrieval and
media-processing events only. No actual retrieval, queries, media access,
processing, execution, provider requests or remote connection.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):

| Native contract | Pinned SDK source/blob |
|---|---|
| Retrieval call/arguments/delta | retrievalcallstep.py 8d16a85c90c3b780fbd9885009e62ffe30801ab7; retrievalcallarguments.py 54897fcc4d9272c9de7a48969b568fd3a1b2b0c2; retrievalcalldelta.py 55b899595e90c328a206b0f559012ff31cd20fbc |
| Retrieval result step/delta | retrievalresultstep.py 231afa29f61e31803e8c78e3c539b7e2f656271b; retrievalresultdelta.py f45bbc5913f1f3fb568729597a1665212fc98c18 |
| Processing call/delta | processingcallstep.py 1e35802bb29e25f6de90177228d5f185651776ab; processingcalldelta.py 46f4f31f79b7dd341ac25079964fa793b2fde8b2 |
| Processing result step/delta | processingresultstep.py b7e069051d80c820ff331febbc06772f172ebb02; processingresultdelta.py c0d0ac021879795cc4a46d01df8b2331b66ec5f6 |

Retrieval full call requires id and arguments object; delta requires
arguments without id. Both carry optional open retrieval_type
(vertex_ai_search, rag_store, exa_ai_search, parallel_ai_search) and
literal signature. Optional queries are data only. Full result requires
call_id; full and delta carry optional is_error and signature; neither
declares a result payload. Any provider extensions are preserved.
Processing full call/result require respective id/call_id and optional
signature; deltas only declare optional signature. No inferred payload
or success/error state; future extension fields are retained.

Inventory correction: prior manual count missed one discriminant. The exact
pinned SDK `_STEP_VARIANTS` dictionary has 24 distinct keys, not 23
(blob 55db818e61708c0375eff59b84ce9bd8a02d716a); delta has 29
(blob c8107155ffbed996466ce86eb53b09477e82ecc3). Now 24/24 Step variants,
29/29 Delta variants, 7/7 SSE event envelopes, 5/5 common Content variants,
6/6 function-result subcontent variants; remaining discriminators were completed by the final native wire slice. Nested tool declarations are not fully typed. These counts
are envelope/variant coverage, not overall API completeness.
