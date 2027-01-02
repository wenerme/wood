# Gemini embedding operation reference

The existing native EmbedContent DTOs retain singular unary versus ordered
batch responses, native task enumeration, flat and nested config fields,
exact vector number lexemes, shape, usage details, and arbitrary
extensions. This slice reuses those DTOs; no new encoding framework or SDK
client.

Sources verified 2027-01-02:
- [Embeddings](https://aistudio.google.com/api-reference/embeddings),
  [Embed content](https://aistudio.google.com/api-reference/embeddings/embed-content),
  [Batch embed contents](https://aistudio.google.com/api-reference/embeddings/batch-embed-contents).
- Pinned official `@google/genai@3.12.0` `dist/index.mjs`:
  `embedContentParametersPrivateToMldev`, `embedContentConfigToMldev`,
  `embedContentResponseFromMldev`, `tContentsForEmbed` and
  Models private embedding request method.

The actual pinned SDK uses `batchEmbedContents` for both one and many
inputs in Developer API mode; string content becomes role=user Parts, and
taskType/title/outputDimensionality appear at each flat batch item. The
SDK rejects autoTruncate=false in this mode before Fetch, unlike the
separately documented native nested configuration. SDK accessors pass
through embeddings and usage metadata but discard unknown root members.
SDK/platform-only ContentEmbeddingStatistics and EmbedContentMetadata are
not part of the documented Developer API base response; they remain
extensions without aliasing them to native fields.

The versioned native operation declarations now share one unversioned
configured base URL with Models, GenerateContent and Interactions.
The explicit model ID can be bare for batch binding or a native model
resource; every body model must already match its canonical resource.
Existing versioned-base operation entry points are preserved.

| Workflow | Verification |
| --- | --- |
| SDK two-text batch | Exact POST, flat task/title/dimension, role, ordered fixture vectors/shape, usage, root extension behavior |
| SDK single text | Same batch route, one returned vector |
| SDK unsupported config | Explicit no-Fetch rejection |
| SDK HTTP 400 | Fixture-only native error |
| Native direct unary | Separate authoritative documented route, nested config, singular response |
| Native declaration | Unversioned base + explicit version, path escaping and body identity; no retry |

All vector values are synthetic fixture observations, not model-produced
embeddings. There is no provider request, actual credential, model
execution, data upload or auto-retry.

- `pnpm exec vitest run --config vitest.config.ts tests/reference/google-embedding-workflow.test.ts`
- `node tests/reference/google-embedding-replay.ts`
- `blood test wood.api.google.operations --engine native --offline`
