# Interactions native tool declaration metadata

Independent Schema First contract: no registration, discovery, token use,
credentials, runtime invocation, code execution, tool loading, location
lookup, file/media access, search, URL retrieval, networking or provider
request. Declarations in SystemInput remain inert wire data. This scope
does not implement any execution behavior or confer access to tools.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions)
`tool.py` blob 720e6012f270f9cd1a8367e8e8d4cc496dc2ddf4
contains exactly ten native discriminators.

Seven declarations typed after this slice:
- function (prior FunctionDefinition, function.py debd33d56664b16312a2abb1c4b8526d9602501e).
- google_search (googlesearch.py 319db2c9d02598c15a964d95f03e06574c24af7c): optional open search_types list, same native string inventory as call step.
- google_maps (googlemaps.py 6a7b40e5a9260ce095dfdd978a7aefef679850d2): optional enable_widget and exact numeric latitude/longitude, no location acquisition, normalization, range enforcement or widget rendering.
- file_search (filesearch.py 9c5a15b1f5c961429f621753a32ff48b02898f91): optional store names, opaque filter string and nonnegative top_k. Never access stores or evaluate filters.
- url_context (urlcontext.py 301b9f3f7c625668aa54751b289cb8d91e1c7b92): fixed discriminator/no configurable fields.
- code_execution (codeexecution.py eb6ef313182f6582282342f41f4f277fdb6646e4): fixed discriminator/no configurable fields, inert marker only.
- tool_search (toolsearch.py 2a8567444be303060b28cdd91c897679dedaed83): description, open execution mode (client/server), name, raw parameters Any. Optional typed authoring or projection reuses wood.jsonschema.Schema without implying validation against a provider's schema subset.

Remaining known computer_use, mcp_server and retrieval declarations
and future types stay explicitly opaque. Their fields are not claimed as
typed coverage. Each union discriminator is owned by its typed/opaque
variant and checked. Missing/null/empty, explicit false/zero and unknown
nested fields retain native semantic round trips.

Separate ToolDefinition discriminator inventory is **7/10**; previously
verified Step24/24 and Delta29/29, SSE envelope7/7 are unaffected.
No claim of complete unary, nested declaration or execution coverage.
