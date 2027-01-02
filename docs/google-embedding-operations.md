# Google native embedding operations

The optional capability-free `wood.api.google.operations` package binds
the native `wood.api.google.embed_content` DTOs to the existing `wood.req`
contract. It does not add an HTTP dependency to the independently usable
schema package, or require a dedicated provider client.

The official [Gemini REST embedding methods](https://aistudio.google.com/api-reference/embeddings)
declare POST `/v1beta/models/{model}:embedContent` and
`/v1beta/models/{model}:batchEmbedContents`. These are custom method
suffixes under [AIP-136](https://google.aip.dev/136), not extra path
segments and not a percent-encoded literal colon. The portable resolver
therefore has a narrowly scoped terminal CustomVerb parameter
declaration: dynamic model ID is component-encoded exactly once, the
colon is literal, and the declaration-owned verb is validated. There is
no generalized raw path or pre-escaped URL template bypass.

- `embed_operation()` and `batch_embed_operation()` return POST, JSON
  declarations with a conservative NonIdempotent replay hint because
  an embedding request can incur billing.
- `prepare_embed(client, options, request)` uses the native required
  model resource in the DTO; `prepare_batch_embed(client, options,
  model_resource, batch)` checks exact model identity against each
  item and optional root model. The model input has the documented
  `models/{id}` resource prefix and one nonempty ID segment. The binder
  makes no model alias/availability/normalization assumptions.
- Both methods force the declared POST/native body but preserve caller
  endpoint, headers/authentication, timeout, query and metadata options.
  The versioned default prefix is
  `https://generativelanguage.googleapis.com/v1beta`. No credentials
  are discovered or injected.
- The body is the DTO's authoritative JSON DOM, encoded once by wood.req.
  Both the older SDK-observed flat fields and documented nested REST config
  survive without translation or SDK-only assumptions. The caller may
  separately check pinned SDK config placement if appropriate.
- `wood.req.execute(request)` requires an injected Transport. A caller
  can inspect the complete request before execution. The binder neither
  executes a request nor retries, logs, redirects, or invokes a model.
- `decode_embed(raw)` and `decode_batch_embed(raw)` return typed outcomes
  with original HTTP status, headers and bytes. Non-2xx status takes
  precedence over JSON body shape, optionally decoding the existing
  Google error envelope (legacy type name GenerateContentError).
  InvalidBody distinguishes malformed UTF-8 and malformed native body
  for 2xx responses. Success means structural decode, not a claim that
  optional vectors or usage observations are present.

Offline fixtures and an independently importing
`examples/google-embedding-operations-probe` exercise both methods,
check the exact URLs and native bodies, retain precise vector values
and drive the same injected transport in native and freestanding builds.
The transport tests use synthetic inputs and responses only; they do not
establish live Google API acceptance, TLS, credentials, or model availability.
Complete Vertex and async batch operations remain separate follow-up work.
