# Vertex native ComputeTokens

This portable schema slice covers the Vertex native request body (`instances`,
`model`, `contents`), response (`tokensInfo`), and per-instance token info
(`tokens`, `tokenIds`, `role`). It is separate from native Developer API
CountTokens: no model invocation, tokenization, authentication, endpoint
construction, or network execution takes place.

Sources: pinned Google Python GenAI 3.12.0 commit
[`bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e),
`google/genai/types.py:12520-12626` and `models.py:178-228`.
The SDK converter puts model in the route, transforms contents, and leaves
the response's token-info entries unmodified. It exposes HTTP options only
as SDK config. Native REST is wider:
[request](https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/rest/v1/projects.locations.publishers.models/computeTokens),
[response](https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/rest/v1beta1/ComputeTokensResponse).
Unlike that SDK convenience signature, native REST accepts `instances` and an
optional body `model`. Do not automatically promote these to route fields.

The proto JSON int64 canonical output is a string. TokenId.new(i64) emits
that form; its checked integer() projection accepts exact integral JSON
numbers as well, preserving numeric lexical form and whether the source
was a string. String lexemes are limited to valid JSON numeric lexemes
within signed int64 range (no whitespace or leading plus). No floats or
SDK coercions. Token bytes remain base64 wire strings, consistent with the
existing Google Blob DTO; this is structural decoding, not base64 validation
or UTF-8 decoding. Lists remain independent without inferred cardinality or
token/ID pairing. Missing/null/empty and unknown nested extensions survive.

The transport binding requires Vertex full resource path segmentation and
is intentionally not provided by the Developer API model-id operation.
