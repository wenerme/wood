# Embeddings and rerank wire foundations

The initial portable wire definitions are backed by `std.json.Value` through Wood's strict shared wire parser. This preserves unknown members, absent/null/zero/false distinctions, opaque extension content and exact JSON number lexemes; typed views do not round embeddings or scores to binary floats. Decoding validates representative structural requirements rather than full server acceptance rules. `encode()` provides semantic JSON round trips, not original whitespace or string-escape bytes. No HTTP or provider execution is implemented by these packages.

## OpenAI embeddings

Reference: [Create embeddings](https://developers.openai.com/api/reference/resources/embeddings/methods/create) and [Wode OpenAIEmbeddingsSchema](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/api/openai-embeddings/schema/OpenAIEmbeddingsSchema.ts).

`wood.api.openai.EmbeddingsRequest`, `EmbeddingsResponse`, `Embedding` and `EmbeddingsUsage` expose native views. Input discrimination covers one string, a homogeneous string batch, non-negative integral token IDs and batches of token IDs. The Wode llama.cpp-compatible `prompt_string`/`multimodal_data` object is an explicitly recognized provider-specific extension, not a claimed official OpenAI modality. Empty inputs and mixed array types are rejected in accordance with documented upstream input rules; the stricter non-negative `u64` token-ID domain is exact, including integral decimal/exponent spellings, rather than a JS-number approximation. Dimensions, if set, must be positive. `encoding_format` understands `float` and `base64`, preserving an unknown encoding string rather than silently replacing it. This is deliberately more open than Wode's closed enum.

The response validates its object tags, model, data items, index and numeric vector or base64 string. The usage object is optional for Wode-compatible providers, and explicit null remains distinguishable from absent. Present counts must be non-negative integral `u64`. `Embedding.coordinate(index)` returns the exact JSON numeric text; callers that need numerical computation select their precision. Base64 is kept opaque: no byte decoding, length, IEEE encoding or dimension validation. No provider token-counting rules, model-specific limits, batch ceilings, cross-response index checks or request/response consistency checks are implemented.

## Jina rerank

References: [Jina Search Foundation API](https://api.jina.ai/docs), [official reranker API and request options](https://jina.ai/reranker/) and [Wode JinaRerankSchema](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-client/src/api/jina-rerank/schema/JinaRerankSchema.ts).

`wood.api.jina.RerankRequest`, `RerankResponse`, `RerankResult` and `RerankUsage` preserve text and text/image-object queries, text and extension-object documents, optional controls (`top_n`, `max_doc_length`, `return_documents`, `return_embeddings`), original document index, relevance score, optional returned document, optional embedding vector and usage. A document object can represent unknown provider-specific content; query content must be one of the supported representative forms. Known query/option fields are type-checked, and non-null `top_n` and `max_doc_length` must be positive. The score is represented as its original numeric lexeme instead of enforcing a probability range or converting it to a binary float; ranking order is preserved as received. Results' indices are exact non-negative integers; presence/absence of usage and returned document/vector is preserved. The wire layer does not sort results, impose model-specific limits, validate image/base64 bytes, verify index uniqueness or apply score normalization. Other provider-specific rerank protocols remain distinct.

## Google Gemini EmbedContent

Native DTOs under `wood.api.google.embed_content` separately model
`Request` / `Response` and `BatchRequest` / `BatchResponse`.
They reuse the existing Google Content/Part and modality token count
contracts; no new transport or normalized embedding facade is required.

Sources: pinned googleapis/python-genai bbd1aae3 types.py (EmbedContentConfig,
ContentEmbedding and EmbedContentResponse declarations); models.py
750–1099 (_EmbedContentConfig_to_mldev / _to_vertex,
_EmbedContentParametersPrivate_to_mldev / _to_vertex,
_EmbedContentResponse_from_mldev); older native Mldev
generative_service.proto blob 6c3ff50b92d32f5c3d3eeef73a736761d5fa1990;
[Gemini REST EmbedContent](https://aistudio.google.com/api-reference/embeddings/embed-content)
and [Embeddings inventory](https://aistudio.google.com/api-reference/embeddings).

The pinned SDK Developer API emits batch requests with flat per-item
taskType/title/outputDimensionality and model bound in the path and
repeated in each item. It rejects its SDK-level mime_type, auto_truncate,
document_ocr and audio_track_extraction inputs for that mode. The current
unary REST docs also show a distinct nested embedContentConfig. The DTO
preserves both observed placements without converting between them, and
validate_sdk_mldev_config_placement optionally checks the pinned SDK flat
config placement only. This does not assert that newer REST rejects the
nested form. The pinned Vertex converters have a separate PREDICT
instances/parameters envelope and EMBED_CONTENT/BATCH_EMBED_CONTENTS
nested config placement; complete Vertex request/response envelopes,
SDK convenience coercion, async batch and operations remain future work.

The native unary response owns singular embedding and the native batch
owns ordered embeddings. Vector Number values preserve their exact
lexemes; shape and the current REST usageMetadata.promptTokenDetails
are typed. The pinned SDK observes an SDK-wide UsageMetadata and Vertex
statistics, so unreconciled wire fields such as promptTokensDetails and
statistics remain extensions rather than aliases. Required model/content
are structural; batch root model is optional to accommodate actual SDK
emission. validate_models compares explicit model resource identity
with the caller-provided path model. No local model availability,
dimensionality policy, count normalization, token estimation, inference,
file access or network execution is implemented. Type codecs admit future
TaskType strings, null/absent and unknown nested extensions.

The importing google-embedding-probe builds the native request shapes and
consumes a synthetic exact vector fixture; the repository WASM task includes
its exported entry. The package tests cover typed construction, placement,
batch identity, presence, numeric fidelity, unknown fields and malformed
known values. This is a representative native unary/batch slice, not a
claim of complete provider protocol coverage.

## Verification

Blood 0.0.30: focused native tests cover each provider (3 tests per provider), including all documented embedding input variants, unknown fields, precise vector and score number strings, nullable options, zero usage, unknown content and invalid representative requests/responses. Both packages have `caps: []`. Existing native protocol packages can be imported independently of transport or client infrastructure.
