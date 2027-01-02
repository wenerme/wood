# Google native CountTokens

Native `wood.api.google.count_tokens` is independent of transport and token
calculation. It reuses existing Google Content, Tool, GenerationConfig and
modality token count types. Its structural wire contract does not run a
tokenizer, infer token counts, resolve a model, or call a provider.

## Reference boundaries

- Fixed Google Python SDK bbd1aae3 types.py 12406–12505
  (CountTokensConfig, _CountTokensParameters, CountTokensResponse);
  models.py 335–509 explicitly rejects root system_instruction, tools and
  generation_config in SDK Mldev, maps all three root fields for Vertex,
  binds model in the URL, and maps the returned totalTokens plus Mldev
  cachedContentTokenCount. Its count_tokens methods use `{model}:countTokens`
  (sync 5701/5710, async 7999). SDK HTTP response/config fields are not
  native wire members.
- Native Mldev generative_service.proto blob
  6c3ff50b92d32f5c3d3eeef73a736761d5fa1990 and
  [current Gemini REST CountTokens](https://aistudio.google.com/api-reference/tokens/count-tokens)
  define direct contents versus nested generateContentRequest, and response
  modality token detail arrays that the pinned SDK response DTO omits.
- Vertex v1 prediction_service.proto blob
  e6c8414e2cfd8a30687010090734fcc30d8ccede defines typed root
  systemInstruction/tools/generationConfig, model-specific protobuf Value
  instances and totalBillableCharacters. Those fields are preserved without
  claiming the pinned SDK maps or supports every native field.

## Request and response

The root native DTO has distinct direct `contents` and nested
`generateContentRequest` alternatives. The nested GenerateRequest owns its
required model field and reuses the ordinary typed GenerateContent body,
flattening its DOM without extra encoding or copying a second source of
truth. Model-name collisions in the embedded body fail explicitly.
The ordinary path model remains an external binding, not a synthesized
body field. The docs describe two mutually exclusive native inputs;
`validate_mldev_choice()` checks that both are not present without
inventing a minimum length. Tolerant native decoding preserves mixed
forms for inspection. `validate_mode()` checks the pinned SDK's explicit
root-config exclusions only; native nesting is documented by REST but
not exposed by that SDK convenience method. The native Vertex
`instances` array owns arbitrary JSON Values rather than imposing a
generic prediction schema. Unknown members, missing, explicit null,
empty arrays and exact numeric lexemes in opaque fields survive.

Root token/character counters use u64 bounded to the native nonnegative
int32 domain, preserving explicit zero and absent/null. Reusable
ModalityTokenCount values preserve the existing Google wire contract
including unknown modalities. No synthetic totals, cache accounting or
model-specific tokenizer semantics are inferred.

## Declarative operation

`wood.api.google.operations.count_tokens_operation()` declares ordinary
JSON POST `/v1beta/models/{model}:countTokens`, replay Unknown (no automatic
retry). `prepare_count_tokens` binds the explicit model resource with
the existing custom-verb path resolver, validates the documented native
contents/nested choice and supplies the authoritative DTO body. It
removes inherited alt overrides for its JSON outcome, leaves other
headers, caller authentication, options and endpoint explicit, and
does not impose SDK-only mode restrictions or construct a client wrapper.
Model path and nested model are separately supplied; this binder does not
rewrite them or claim the provider accepts a mismatched pair.
`decode_count_tokens` reuses typed Google Outcome retaining exact raw
response bytes, status and headers, with existing native error envelope.
Execution requires the caller's injected transport; no live HTTP,
credential use or local token calculation is implemented.

The independent importing `examples/google-count-tokens-probe` constructs
a nested typed generation body and verifies the declared path and native
response through a deterministic mock transport. Tests cover native
request alternatives, mode distinction, unknown fields, collisions,
missing/null/zero counts, int32 bounds, direct and nested operation
requests and typed errors. Vertex endpoint/operation binding and ComputeTokens
remain separate protocol work.
