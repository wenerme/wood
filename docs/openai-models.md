# OpenAI Models native wire

`wood.api.openai` provides `Model`, `ListModelsParams`,
`ListModelsResponse` and `ModelDeleted`, each in its own focused source file,
for GET /models, GET /models/{model} and DELETE /models/{model}. The endpoint
metadata has no assumed inference capability. Deletion is a schema and
metadata declaration only; no request execution is implemented.

The model ID, object, creation timestamp and owner are typed. Integer
fields preserve exact unsigned integral semantics and original number
lexemes. `shutdown_date` is an optional nullable wire string; no calendar
validity is inferred. Duplicate queried fields and malformed known values
fail; unknown members remain in the native DOM. Legacy/current pages can be
empty, with independent absent/null/cursor/flag values. `pagination()`
reports legacy, indeterminate, end or explicit continuation, and rejects
true `has_more` without a usable cursor and nonempty data. No cursor is
fabricated from a model ID. The caller owns its own request budget, stale
cursor detection, deduplication and sorting.

`ListModelsParams` is declarative JSON representation of GET query fields:
`after`, `limit` (1–10,000), `order` (asc/desc or preserved unknown spelling).
No automatic default or null transmission is implied. Current documented
server defaults are limit 10,000 and newest-first order; preserve ordering
when continuing. Unknown order and null remain represented, not claimed
accepted by the provider. `ModelDeleted` preserves explicit false and the
open string object field.

References: [OpenAI List models](https://developers.openai.com/api/reference/resources/models/methods/list),
[Retrieve model](https://developers.openai.com/api/reference/resources/models/methods/retrieve/),
[Delete fine-tuned model](https://developers.openai.com/api/reference/resources/models/methods/delete),
[Wode legacy DTOs](https://github.com/wenerme/wode/blob/main/packages/wener-client/src/openai/types.ts).
Offline synthetic tests and freestanding WASM, no provider calls or credentials.
