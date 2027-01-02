# Interactions unary resource

Native Interaction response DTO independent of request DTOs and partial
lifecycle Snapshot. Inert wire data only, no provider calls, continuation,
media generation/playback, credentials or tool execution.

The pinned Python GenAI 3.12.0
[interaction.py](https://github.com/googleapis/python-genai/blob/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions/interaction.py)
blob cd185929053d8676ba7b4f3dfc59aad3a28ff7c2 declares 31 root fields.
Two explicitly SDK-added convenience fields (continuation_ids, output_text)
are not native typed fields: they remain preserved as extensions. Three
media output helper fields (output_audio/image/video) may be received
directly; existing native media DTOs encode/decode them without synthesis.
Thus 29 non-SDK-only fields represented, including three hybrid helper
fields separately marked; no claim about whether a server emits them.

Status is the only required field in the pinned SDK representation; id,
timestamps and steps are optional despite descriptive required wording.
Do not copy the SDK's default empty ID, automatic continuation merging,
derived output conveniences, or legacy outputs-to-steps coercion.
Retain absent/null/empty/zero, open status, order, unknown nested fields,
and raw legacy extensions. Existing Step, Usage, Error, model/agent config,
Input, environment, response format, labels, modality, tools and webhook
DTOs are reused. Agent/environment/generation/response format/safety
nested coverage remains partial and is explicitly marked in inventory.
A successful decode or completed status does not establish task success.
