# Gemini typed function-response media references

The native FunctionResponse previously exposed its ordered parts as one
opaque JSON array. It now uses FieldPatch<Vec<FunctionResponsePart>>,
preserving known nested types, extension fields and missing/null/empty
wire distinctions. This is a typed API change for consumers constructing
that field: decode existing wire values with FunctionResponse.from_value
or use the typed vector. Existing raw protocol decode/encode remains
compatible for structurally valid parts. The known two non-null data
members are mutually exclusive; unknown future-only values remain opaque.
Partial known metadata continues to decode, while optional
validate_known_data checks documented complete inline data/MIME or
URI/MIME presence separately.

Pinned official @google/genai 3.12.0 dist/genai.d.ts:
FunctionResponse, FunctionResponsePart, FunctionResponseBlob,
FunctionResponseFileData, PartMediaResolution, VideoMetadata,
DocumentMetadata, SpreadsheetMetadata and AudioMetadata. The actual
dist/index.mjs Mldev Part converter passes through functionResponse.
Official current schema also describes FunctionResponse.parts and
displayName references, e.g. the
[Gemini API embedding schema](https://aistudio.google.com/api-reference/embeddings)
includes the shared native Part/FunctionResponse schema.
This slice does not reproduce SDK host-side media helpers.

Coverage:
- FunctionResponsePart: all 8 pinned properties typed.
- Blob and FileData share existing native wire shapes, not duplicated.
- PartMediaResolution 2 fields, VideoMetadata 4,
  DocumentMetadata 3, SpreadsheetMetadata 3, existing AudioMetadata 2.
- Media-processing, resolution and layer values are open strings.
  Numeric fields are exact typed wire values; no model-specific
  validation or clamping is inferred.

An independent fixture exercises the pinned official SDK, with a
caller-supplied inline reference and a URI reference linked from the
function-result object. The exact outgoing typed request matches the
fixture, including nested unknowns and metadata. All bytes, MIME and URL
strings are inert fixture values; no media decoding or download, tool
execution, actual provider request or credential access occurs.
Existing ordinary Content Part metadata remains unchanged, with future
migration to shared DTOs a separate scope.

- pnpm exec vitest run --config vitest.config.ts tests/reference/google-function-response-media.test.ts
- node tests/reference/google-function-response-media-replay.ts
- blood test wood.api.google wood.api.google.operations --engine native --offline
