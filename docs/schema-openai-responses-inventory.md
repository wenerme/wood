# OpenAI Responses schema inventory

Scope: official OpenAI [Responses API reference](https://developers.openai.com/api/reference/resources/responses), [streaming events](https://developers.openai.com/api/reference/resources/responses/streaming-events), [WebSocket events](https://developers.openai.com/api/reference/resources/responses/websocket-events), and generated [Python SDK 3.77.0](https://github.com/openai/openai-python/tree/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses), pinned to commit 3b72e6a13e23e746405fd3fe0b30746cda2c5532 (2026-12-30). Lists below are extracted from declarations, not copied prose. The API reference is live and can diverge; missing or additional variants should remain wire-preserved while the pin is updated.

## HTTP operations

| Method | Path after /v1 | Request / query | Native result |
|---|---|---|---|
| POST | /responses | ResponseCreateParams | Response / SSE ResponseStreamEvent |
| GET | /responses/{response_id} | ResponseRetrieveParams | Response / SSE ResponseStreamEvent (stream and starting_after query) |
| DELETE | /responses/{response_id} | path id only | SDK returns None (no fabricated deletion object) |
| POST | /responses/{response_id}/cancel | path id only; background response | Response |
| POST | /responses/compact | ResponseCompactParams | CompactedResponse |
| GET | /responses/{response_id}/input_items | InputItemListParams | cursor list of ResponseItem |
| POST | /responses/input_tokens | InputTokenCountParams | InputTokenCountResponse |

Metadata declarations enumerate all seven HTTP operations, not seven implemented clients/codecs. Existing Create request transport remains compatible. WebSocket connection uses the Responses endpoint with distinct client/server event envelopes; it is not an additional HTTP inference operation. No automatic retry or cancellation transport added.

## Top-level field inventory

- **ResponseCreateParamsBase (35 incl. stream)**: `access_programs`, `background`, `background_options`, `context_management`, `conversation`, `image`, `include`, `input`, `instructions`, `max_output_tokens`, `max_tool_calls`, `metadata`, `model`, `moderation`, `parallel_tool_calls`, `previous_response_id`, `prompt`, `prompt_cache_key`, `prompt_cache_options`, `prompt_cache_retention`, `reasoning`, `safety_identifier`, `service_tier`, `storage_routing`, `store`, `stream_options`, `temperature`, `text`, `tool_choice`, `tools`, `top_logprobs`, `top_p`, `truncation`, `user`, `stream`.
- **Response (39)**: `id`, `access_programs`, `created_at`, `error`, `incomplete_details`, `instructions`, `metadata`, `model`, `object`, `output`, `parallel_tool_calls`, `temperature`, `tool_choice`, `tools`, `top_p`, `background`, `completed_at`, `conversation`, `image`, `input_transformations`, `max_output_tokens`, `max_tool_calls`, `moderation`, `previous_response_id`, `prompt`, `prompt_cache_diagnostics`, `prompt_cache_key`, `prompt_cache_options`, `prompt_cache_retention`, `reasoning`, `safety_identifier`, `service_tier`, `status`, `text`, `tool_usage`, `top_logprobs`, `truncation`, `usage`, `user`.
- **ResponseCompactParams (12)**: `model`, `image`, `input`, `instructions`, `previous_response_id`, `prompt_cache_key`, `prompt_cache_options`, `prompt_cache_retention`, `reasoning`, `safety_identifier`, `service_tier`, `tools`.
- **CompactedResponse (8)**: `id`, `created_at`, `object`, `output`, `safety_identifier`, `usage`, `image`, `service_tier`.
- **ResponseRetrieveParamsBase (4 incl. stream)**: `include`, `include_obfuscation`, `starting_after`, `stream`.
- **InputItemListParams (4)**: `after`, `include`, `limit`, `order`.
- **InputTokenCountParams (13)**: `access_programs`, `conversation`, `input`, `instructions`, `model`, `parallel_tool_calls`, `personality`, `previous_response_id`, `reasoning`, `text`, `tool_choice`, `tools`, `truncation`.
- **InputTokenCountResponse (2)**: `input_tokens`, `object`.
- **ResponseUsage (5)**: `input_tokens`, `input_tokens_details`, `output_tokens`, `output_tokens_details`, `total_tokens`.

The SDK Create pin separates optional stream=false from required stream=true; retrieve likewise has distinct streamed/non-streamed declarations. created_at / completed_at are floating-number declarations in Response (compaction created_at is integer); typed DTO retains raw numeric lexemes for timestamps instead of rounding. Compact and count use their own request bodies, not Create aliases. Input item pagination and retrieve event-cursor query are independent of body schema.

## Discriminated variant inventory

### ResponseInputItemParam: 43 SDK alternatives, 39 discriminator tags

`message`, `file_search_call`, `computer_call`, `computer_call_output`, `web_search_call`, `function_call`, `function_call_output`, `tool_search_call`, `tool_search_output`, `additional_tools`, `configuration_update`, `reasoning`, `reasoning_deadline`, `current_time_reminder`, `clock_call`, `clock_call_output`, `compaction`, `image_generation_call`, `code_interpreter_call`, `local_shell_call`, `local_shell_call_output`, `shell_call`, `shell_call_output`, `apply_patch_call`, `apply_patch_call_output`, `mcp_list_tools`, `mcp_approval_request`, `mcp_approval_response`, `mcp_call`, `custom_tool_call_output`, `custom_tool_call`, `compaction_trigger`, `item_reference`, `program`, `program_output`, `video_metadata_call`, `video_read_call`, `video_metadata_call_output`, `video_read_call_output`.

### ResponseOutputItem: 37 SDK alternatives, 37 discriminator tags

`message`, `file_search_call`, `function_call`, `function_call_output`, `web_search_call`, `computer_call`, `computer_call_output`, `reasoning`, `reasoning_deadline`, `current_time_reminder`, `clock_call`, `clock_call_output`, `program`, `program_output`, `tool_search_call`, `tool_search_output`, `additional_tools`, `compaction`, `image_generation_call`, `code_interpreter_call`, `local_shell_call`, `local_shell_call_output`, `shell_call`, `shell_call_output`, `apply_patch_call`, `apply_patch_call_output`, `mcp_call`, `mcp_list_tools`, `mcp_approval_request`, `mcp_approval_response`, `custom_tool_call`, `custom_tool_call_output`, `video_metadata_call`, `video_metadata_call_output`, `video_read_call`, `video_read_call_output`, `configuration_update`.

### ResponseItem: 38 SDK alternatives, 37 discriminator tags

`message`, `file_search_call`, `computer_call`, `computer_call_output`, `web_search_call`, `function_call`, `function_call_output`, `tool_search_call`, `tool_search_output`, `additional_tools`, `configuration_update`, `reasoning`, `reasoning_deadline`, `current_time_reminder`, `clock_call`, `clock_call_output`, `program`, `program_output`, `compaction`, `image_generation_call`, `code_interpreter_call`, `local_shell_call`, `local_shell_call_output`, `shell_call`, `shell_call_output`, `apply_patch_call`, `apply_patch_call_output`, `mcp_list_tools`, `mcp_approval_request`, `mcp_approval_response`, `mcp_call`, `custom_tool_call`, `custom_tool_call_output`, `video_metadata_call`, `video_read_call`, `video_metadata_call_output`, `video_read_call_output`.

### ResponseContextInputItemParam: 38 SDK alternatives, 35 discriminator tags

`message`, `file_search_call`, `computer_call`, `computer_call_output`, `web_search_call`, `function_call`, `function_call_output`, `tool_search_call`, `tool_search_output`, `additional_tools`, `configuration_update`, `reasoning`, `reasoning_deadline`, `current_time_reminder`, `clock_call`, `clock_call_output`, `compaction`, `image_generation_call`, `code_interpreter_call`, `local_shell_call`, `local_shell_call_output`, `shell_call`, `shell_call_output`, `apply_patch_call`, `apply_patch_call_output`, `mcp_list_tools`, `mcp_approval_request`, `mcp_approval_response`, `mcp_call`, `custom_tool_call_output`, `custom_tool_call`, `compaction_trigger`, `item_reference`, `program`, `program_output`.

### ResponseWebsocketInputItemParam: 49 SDK alternatives, 39 discriminator tags

`message`, `file_search_call`, `computer_call`, `computer_call_output`, `web_search_call`, `function_call`, `function_call_output`, `tool_search_call`, `tool_search_output`, `additional_tools`, `configuration_update`, `reasoning`, `reasoning_deadline`, `current_time_reminder`, `clock_call`, `clock_call_output`, `compaction`, `image_generation_call`, `code_interpreter_call`, `local_shell_call`, `local_shell_call_output`, `shell_call`, `shell_call_output`, `apply_patch_call`, `apply_patch_call_output`, `mcp_list_tools`, `mcp_approval_request`, `mcp_approval_response`, `mcp_call`, `custom_tool_call_output`, `custom_tool_call`, `compaction_trigger`, `item_reference`, `program`, `program_output`, `video_metadata_call`, `video_read_call`, `video_metadata_call_output`, `video_read_call_output`.

### ResponseUserInputContentParam: 7 SDK alternatives, 5 discriminator tags

`input_text`, `input_image`, `input_file`, `input_audio`, `input_video_reference`.

### ResponseInputContentParam: 3 SDK alternatives, 3 discriminator tags

`input_text`, `input_image`, `input_file`.

### ResponseStreamEvent: 59 SDK alternatives, 59 discriminator tags

`response.audio.delta`, `response.audio.done`, `response.audio.transcript.delta`, `response.audio.transcript.done`, `response.code_interpreter_call_code.delta`, `response.code_interpreter_call_code.done`, `response.code_interpreter_call.completed`, `response.code_interpreter_call.in_progress`, `response.code_interpreter_call.interpreting`, `response.compaction.compacting`, `response.completed`, `response.content_part.added`, `response.content_part.done`, `response.created`, `error`, `response.file_search_call.completed`, `response.file_search_call.in_progress`, `response.file_search_call.searching`, `response.function_call_arguments.delta`, `response.function_call_arguments.done`, `response.shell_call_command.added`, `response.shell_call_command.delta`, `response.shell_call_command.done`, `response.shell_call_output_content.delta`, `response.shell_call_output_content.done`, `response.in_progress`, `response.failed`, `response.incomplete`, `response.output_item.added`, `response.output_item.done`, `response.reasoning_summary_part.added`, `response.reasoning_summary_part.done`, `response.reasoning_summary_text.delta`, `response.reasoning_summary_text.done`, `response.reasoning_text.delta`, `response.reasoning_text.done`, `response.refusal.delta`, `response.refusal.done`, `response.output_text.delta`, `response.output_text.done`, `response.web_search_call.completed`, `response.web_search_call.in_progress`, `response.web_search_call.searching`, `response.image_generation_call.completed`, `response.image_generation_call.generating`, `response.image_generation_call.in_progress`, `response.image_generation_call.partial_image`, `response.mcp_call_arguments.delta`, `response.mcp_call_arguments.done`, `response.mcp_call.completed`, `response.mcp_call.failed`, `response.mcp_call.in_progress`, `response.mcp_list_tools.completed`, `response.mcp_list_tools.failed`, `response.mcp_list_tools.in_progress`, `response.output_text.annotation.added`, `response.queued`, `response.custom_tool_call_input.delta`, `response.custom_tool_call_input.done`.

### ResponsesClientEventParam: 5 SDK alternatives, 5 discriminator tags

`response.create`, `response.steer`, `content_part_buffer.create`, `content_part_buffer.append`, `content_part_buffer.delete`.

### ResponsesServerEvent: 65 SDK alternatives, 65 discriminator tags

`response.audio.delta`, `response.audio.done`, `response.audio.transcript.delta`, `response.audio.transcript.done`, `response.code_interpreter_call_code.delta`, `response.code_interpreter_call_code.done`, `response.code_interpreter_call.completed`, `response.code_interpreter_call.in_progress`, `response.code_interpreter_call.interpreting`, `response.compaction.compacting`, `response.completed`, `response.content_part.added`, `response.content_part.done`, `response.created`, `response.file_search_call.completed`, `response.file_search_call.in_progress`, `response.file_search_call.searching`, `response.function_call_arguments.delta`, `response.function_call_arguments.done`, `response.shell_call_command.added`, `response.shell_call_command.delta`, `response.shell_call_command.done`, `response.shell_call_output_content.delta`, `response.shell_call_output_content.done`, `response.in_progress`, `response.failed`, `response.incomplete`, `response.output_item.added`, `response.output_item.done`, `response.reasoning_summary_part.added`, `response.reasoning_summary_part.done`, `response.reasoning_summary_text.delta`, `response.reasoning_summary_text.done`, `response.reasoning_text.delta`, `response.reasoning_text.done`, `response.refusal.delta`, `response.refusal.done`, `response.output_text.delta`, `response.output_text.done`, `response.web_search_call.completed`, `response.web_search_call.in_progress`, `response.web_search_call.searching`, `response.image_generation_call.completed`, `response.image_generation_call.generating`, `response.image_generation_call.in_progress`, `response.image_generation_call.partial_image`, `response.mcp_call_arguments.delta`, `response.mcp_call_arguments.done`, `response.mcp_call.completed`, `response.mcp_call.failed`, `response.mcp_call.in_progress`, `response.mcp_list_tools.completed`, `response.mcp_list_tools.failed`, `response.mcp_list_tools.in_progress`, `response.output_text.annotation.added`, `response.queued`, `response.custom_tool_call_input.delta`, `response.custom_tool_call_input.done`, `error`, `response.steer.accepted`, `response.steer.pending`, `response.steer.failed`, `content_part_buffer.created`, `content_part_buffer.appended`, `content_part_buffer.deleted`.

### ToolParam: 18 SDK alternatives, 20 discriminator tags

`function`, `file_search`, `computer`, `computer_use_preview`, `web_search`, `web_search_2025_08_26`, `mcp`, `code_interpreter`, `clock`, `programmatic_tool_calling`, `image_generation`, `local_shell`, `shell`, `custom`, `namespace`, `tool_search`, `web_search_preview`, `web_search_preview_2025_03_11`, `apply_patch`, `video_read`.

Input message has several schema alternatives (easy text/list, explicit input/output message, media message); the same tag is not enough to infer a unique shape without considering role/content and required members. Audio and video reference variants are distinct and not just image aliases. SSE and WebSocket events overlap but are not identical; WebSocket steering/input-buffer state must remain separate.

## Typed DTO slice in this change

wood.api.openai.responses.CreateRequest declares all 35 top-level keys, with scalar/number fields, string-array include, and typed Input string/items. Other known object/array/union fields are explicitly declared DOM-backed FieldPatch values until their own nested DTOs are built; they are **not** hidden in Extensions. InputItem covers message and function call; MessageContent covers string or parts; InputPart covers text/image/file. Audio/video, tool replay and other known/future variants currently use one authoritative opaque DOM value. Response declares all 39 fields; id/object/output required for compatibility, other known fields preserve missing/null, including SDK-required metadata omitted by compatibility responses. Output message, text/refusal, function call, usage and token details have typed DTOs; remaining nested objects/arrays and items are declared raw or opaque. Both count fields and exact numeric wire forms have explicit handling. This is a verified typed vertical slice, not full protocol typing.

Known fields are owned by typed DTO values, no shadow copy of the original object. Unknown ordered members (including duplicate unknown pairs and raw numeric lexemes) remain in wood.api.wire.Extensions; reserved collisions, duplicate known members, malformed shapes and manually constructed opaque values using already-typed discriminators are rejected. Re-encoding is semantic, not byte-for-byte: known object order and integral spelling may canonicalize, while extension numeric text is preserved. Existing DOM compatibility wrappers and operation/adapters remain unchanged.

Next: type input token count/compact/list/retrieve DTOs and their operation bindings, all audio/video/media variants, reasoning/cache directives, all tool definitions and tool-call/output variants, all stream and WebSocket event DTOs, response annotations/logprobs/error/status shapes, then verify cross-provider wire fixtures. Keep protocol DTOs independent of provider execution, model routing and credentials.
