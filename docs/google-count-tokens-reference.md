# Gemini CountTokens operation reference

Existing native CountTokens DTOs already cover count observations, cache and
prompt modality details, and the direct contents or nested
generateContentRequest alternatives. The nested request reuses the
GenerateContent body and its typed tool declarations; no duplication of
protocol DTOs. This addition integrates the pinned official SDK reference
with an explicit-version route on the same unversioned base as other
Google operations. Existing versioned-base functions remain usable.

Sources verified 2027-01-02:
- [Counting tokens](https://aistudio.google.com/api-reference/tokens/count-tokens):
  native POST model route, direct content vs nested GenerateContent
  request, and native count response.
- Pinned `@google/genai@3.12.0` `dist/index.mjs`:
  `countTokensParametersToMldev`, `countTokensConfigToMldev`,
  `countTokensResponseFromMldev`, `tContents`, Models
  `countTokens` implementation.

The actual Developer API SDK sends plain contents, including a role=user
wrapper for strings and ordered conversation history. It rejects root
systemInstruction/tools/generationConfig before transport and does not expose
the nested generateContentRequest in that converter. The native nested
form is documented separately and can contain typed steering content and
tool definitions without executing tools.

The SDK's response converter forwards totalTokens and
cachedContentTokenCount (including zero), but drops native modality
details and unknown fields. Wood retains those native wire fields,
distinguishes missing/null/zero and does not add/subtract or infer token
counts. The existing native int32 range and error-envelope validation
remain unchanged.

| Case | Offline evidence |
| --- | --- |
| SDK scalar string | Exact role/user body; zero total/cache |
| SDK ordered history | Exact request; separate total/cache |
| SDK root config | All three rejected before Fetch |
| SDK/native HTTP 400 | Native error envelope and raw response |
| Native documented nested request | Typed GenerateRequest + system and function schema; response details |
| Versioned request | Shared base, path escaping, mixed native choice refusal, legacy compatibility |

These fixture token counts are synthetic observations, not actual tokenizer
results. No tokenizer, inference, provider network, actual credentials or
tool execution is performed.

- `pnpm exec vitest run --config vitest.config.ts tests/reference/google-count-tokens-workflow.test.ts`
- `node tests/reference/google-count-tokens-replay.ts`
- `blood test wood.api.google.operations --engine native --offline`
