# Gemini Developer API base model discovery

Schema First scope: all 13 fields listed for the native base Model resource
and both documented List/Get contracts, independent of transport. This does
not implement Vertex AI, tuning, model capabilities inference or automatic
paging. The Model DTO is tolerant of sparse responses; explicit
`validate_required()` checks the documented required name, baseModelId and
version separately.

Sources verified 2027-01-02:
- [Models](https://aistudio.google.com/api-reference/models),
  [List Models](https://aistudio.google.com/api-reference/models/list-models),
  [Get Model](https://aistudio.google.com/api-reference/models/get-model).
- Pinned official `@google/genai@3.12.0`,
  `dist/index.mjs` functions `modelFromMldev`, `tunedModelInfoFromMldev`,
  `listModelsConfigToMldev`, `tModelsUrl`, `listModelsResponseFromMldev`,
  and class Models methods `get`, `listInternal`, `list`.
  SDK behavior is not the wire contract: it renames
  `supportedGenerationMethods` to `supportedActions`, drops native
  `baseModelId` and unknown fields, and extracts tuned-model-specific
  metadata. The SDK's queryBase is a routing toggle, not a native query
  parameter; the SDK's filter pass-through is not documented for base
  discovery and is excluded from the typed ListQuery.

| Contract | Typed coverage | Codec | SDK fixture |
| --- | --- | --- | --- |
| Model | 13/13 documented fields | Decode / construct / encode, open methods, exact decimal and unknown extensions | GET and page records |
| ListResponse | 2/2 documented fields | Null/missing/empty page and cursor distinct | Two pages |
| ListQuery | 2/2 documented parameters | Typed query and caller-bound cursor | Explicit next page |
| Get model | 1/1 documented path binding | Bare model ID or models/{id}, escaped once | GET |

Use `wood.api.google.models` directly without `wood.req`. Operations are
pure declarations and codecs; they expose raw status/bytes using the
existing Google Outcome type. A caller supplies a transport, if desired,
and independently decides how to manage a cursor. No model loading,
provider request or tool execution is performed by the library. Model
number types retain exact JSON text, and model names and action strings
are not treated as closed enums.

## Reproducible checks

- `pnpm exec vitest run --config vitest.config.ts tests/reference/google-models.test.ts`
- `node tests/reference/google-models-replay.ts`
- `blood test wood.api.google wood.api.google.operations --engine native --offline`

The official SDK reference uses three deterministic, local injected Fetch
responses, fixture-only API key, and no live network. Its list pager is
explicitly advanced once and the same model is retrieved by ID. Native
replay reads the identical fixture without inheriting SDK defaults or
automatic pagination; preservation of native baseModelId and extensions
is independent from the SDK comparison.
