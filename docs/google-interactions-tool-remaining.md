# Interactions remaining native tool declaration contracts

This slice is an inert data representation, not a policy engine or runtime.
No computer operation, disabling of any local safety mechanism, tool
registration, connection, discovery, network/authentication, provider
request, search/retrieval, real credential use or media processing occurs.
The declarations describe wire data only. Sensitive fields are retained for
caller-directed codec round trips, not logged or used. A consumer must
explicitly decide separate application policy before any later execution.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- computeruse.py 19bd209e31c50ed144b9ab67e482e49b5a1df462: four optional native fields, open environment and declared policy identifier strings, injection-detection flag and excluded names. The fields are not applied to local behavior.
- mcpserver.py d5ba35881d1e9003e69615bacd2b4816e6110a21, allowedtools.py ca04fe09c4754b593e3c0e0fd139c5827444cc37, toolchoicetype.py 9f3a2d7f81c8255a374c3ede5fde361d10b038f4: five optional fields. Allowed tool mode is open; header wire string map as ordered name/value entries preserves duplicate members and case (no HTTP normalization or request). Headers are potentially sensitive data.
- retrieval.py 610c6aaa3689cf5041d047d01b00d09e13a67090: four optional nested config objects plus open retrieval_types, fixed type. Related exaaisearchconfig.py 8c3aa2eeac6f8a16ce772f52ad61cbf4c616671c, parallelaisearchconfig.py 6135fdb01f42e8d9943c9c7ab255a6cf500bb453, vertexaisearchconfig.py 4e8c387065300853fb692d45a1aac4c5c9f77597, ragstoreconfig.py 91f1bc48ccac6b46f49c279c2464694c9f268992.
- RAG nested resources/config: ragresource.py c383a8708af055c45193f5f530562943c6308960, ragretrievalconfig.py 0204c013d1f201534fd22fb7342d2518df224854, filter_.py 22bf39a3e5e14e79093295a9d81b93343dd8a56f (wire key filter), hybridsearch.py 9d0702acc9995897bfad3e1f70175ef8b4d537e7, ranking.py 27056677a581e0821eaace4d8647dcf0a7ba1eb4 (required ranking_config literal rank_service), rankservice.py 27f93bc16066b88cf31ed071802160df0b8a49c6. All declared fields typed, including deprecated RAG count and threshold fields which remain independent. Thresholds and alpha use exact Number lexemes, no float rounding or evaluation. Exa required api_key and Parallel optional api_key are schema strings only (offline fixtures empty/null); custom_provider objects opaque and preserved.

Missing/null/empty and false/zero distinct; unknown extension pairs and
numeric lexemes retained. All ten exact native ToolDefinition discriminators
now typed (future tags remain explicitly opaque). Step 24/24, Delta 29/29,
SSE 7/7 unchanged; this is not a claim of complete unary API coverage.
