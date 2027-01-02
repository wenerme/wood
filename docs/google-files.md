# Gemini Files read-only metadata

Schema First scope covers 14/14 documented File wire fields, all four
known State and Source values plus future identifiers, the one documented
VideoFileMetadata field, the three google.rpc.Status fields, and the
documented ListFiles/GetFile read-only contracts. Timestamp, duration,
SHA-256 text, URI and int64 sizeBytes string spellings are preserved;
the decoder does not fetch, parse media, inspect the filesystem, hash
bytes, or follow URLs. Download URI remains metadata only.

Sources verified 2027-01-02:
- [Files](https://aistudio.google.com/api-reference/files),
  [List Files](https://aistudio.google.com/api-reference/files/list-files),
  [Get File](https://aistudio.google.com/api-reference/files/get-file).
- Official pinned @google/genai@3.12.0 dist/genai.d.ts:
  File_2, FileState, FileSource, FileStatus, ListFilesConfig/Response.
  dist/index.mjs: tFileName, getFileParametersToMldev,
  listFilesConfigToMldev, listFilesResponseFromMldev and Files.list/get.

| Contract | Typed coverage | Details |
| --- | --- | --- |
| File | 14/14 | Missing/null/empty/zero preserved; state/source open |
| VideoMetadata | 1/1 | Exact duration string; extensions |
| Status | 3/3 | Signed int32 code; arbitrary protobuf detail objects |
| ListResponse | 2/2 | Explicit opaque nextPageToken, ordered file records |
| ListQuery | 2/2 | pageSize and pageToken, no auto-pagination |
| GetFile | 1/1 | Documented resource ID, bare or files/{id} |

The File metadata status is distinct from a transport HTTP error. The
SDK returns individual file objects unchanged (including unknown
members), but list response conversion drops unknown root members; Wood
preserves both. The SDK adds its response metadata outside the native
wire. Native operation binding accepts documented 1–40 lowercase
alphanumeric/dash IDs, with no leading/trailing dash, and explicitly
rejects URLs or other aliases even when an SDK convenience normalizer
accepts them. Page size limits remain provider policy; no silent default,
clamp or page fetch is introduced.

The schema package is transport-independent. The read-only operations
reuse the existing collection GET option clearing behavior from Models,
without introducing a generic pager, client wrapper or service runtime.
The fixture has two pages, a GET, a 404 and a failed file status with
detail metadata; no actual files or remote URI contents are used.

- pnpm exec vitest run --config vitest.config.ts tests/reference/google-files.test.ts
- node tests/reference/google-files-replay.ts
- blood test wood.api.google wood.api.google.operations --engine native --offline

Upload, download, register, delete and all host file access are out of
scope. The SDK reference uses injected deterministic local Fetch with a
fixture-only key, no actual provider requests or file transfer.
