# Gemini provider-owned cached-content metadata

This is the external Gemini CachedContent metadata contract, not a local
cache implementation, token holder, refresh policy or provider client.
Read-only scope: 7/7 documented output resource fields (model, name,
displayName, createTime, updateTime, expireTime, usageMetadata),
1/1 Developer API usage field (totalTokenCount), List page fields and
List/Get path/query parameters. SDK-only Vertex usage counters remain
extensions. The input-only contents, TTL, tools and steering definitions
remain unmodified extensions on the tolerant read DTO; no create/update
or delete operation is implemented in this scope.

Sources verified 2027-01-02:
- [Caching](https://aistudio.google.com/api-reference/caching) official
  resource and List/Get method definitions.
- Pinned @google/genai 3.12.0 dist/genai.d.ts: CachedContent,
  CachedContentUsageMetadata, ListCachedContentsConfig/Response,
  GetCachedContentParameters.
- dist/index.mjs: tCachedContentName, getCachedContentParametersToMldev,
  listCachedContentsConfigToMldev, listCachedContentsResponseFromMldev,
  Caches.list/get.

The SDK reference uses two explicit read-only metadata pages, GET by
resource name and 404. Native fixture replay preserves exact expiration
strings and zero counts, unknown fields, opaque cursor and HTTP errors.
Native read-only declaration reuses the Files/Models collection GET
option helper. The returned resource model and cache identifier can be
supplied directly to the existing GenerateContent request declaration;
this is only local request data, no inference or cache access occurs.
No expiration computation, refresh, ownership, policy or actual cache
resource creation is provided. No live provider or credential access.

- pnpm exec vitest run --config vitest.config.ts tests/reference/google-cached-content.test.ts
- node tests/reference/google-cached-content-replay.ts
- blood test wood.api.google wood.api.google.operations --engine native --offline
