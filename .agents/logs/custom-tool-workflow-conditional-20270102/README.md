# Responses custom-tool native DTO workflow

Pinned official openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532 inspected actual source:
- custom_tool.py 4a723b5cc3c4df9decee528e2473313f12f7523e, custom_tool_param.py 8a6e7aaaff16170dfd2c41244cf2e65becda8c72
- shared/custom_tool_input_format.py 62ae8b5761b78d73c03307e093ec355c1861abbb and shared_params/custom_tool_input_format.py f53730e8d2173710eb1923384432722a6fe5c6da
- response_custom_tool_call.py 9b6eb9e56c6d89134cd0bdea12ea432bcee5335f, response_custom_tool_call_param.py 359c7563af68d8b24960c1e5d0becc16ea86ac28
- response_custom_tool_call_output.py f319deeeb1201b2b7888a9bf684ee30ec25303d8, response_custom_tool_call_output_param.py 8aaa309368c22b81639ee484aebcd862c33567b3
- response_custom_tool_call_output_item.py 0279b0f20009548cfa66d135fbb931ad1d0681cd, response_custom_tool_call_item.py bc4ff0e41d657041814efa6ea69d88c0009cc41b
- response_output_item.py cffcf729e0e519776e4ea7af594c33e9f12501df, response_input_item_param.py f110a49a553ee62fdea1dde9c1ee21f82ed6544d, response_item.py 3ebb9a1be8b6eeaf3347306127b292f7c0ee6a20

Native custom declarations preserve text and grammar format, open grammar syntax, allowed callers, optional booleans and unknowns; grammar source is inert and never parsed/executed. Custom-tool call shares native call origin and exact string input, not JSON function args. Input result requires call_id and supports string/parts; parts-only replay supports optional status as pinned input-item union. On plain text output, status remains unknown extension rather than a typed field. Returned output item requires id/status and supports created_by. The returned stored call item has extra required id/status and created_by but is not the normal response output call; it is deliberately deferred until stored item endpoint support. Reuses already verified native FunctionOutput/FunctionOutputPart semantics (text/image/file/audio) instead of duplicate content DTOs. Integrates Tool and InputItem/OutputItem native unions; no runtime invocation, routing or external effects.

Independent source fixtures exercise full declaration/response/replay, returned result, media references, optional null/false/empty, open enums and extension retention. External portable consumer probe. Coverage proposal 117 unique conditional sites (16 declarations, 55 fields, 46 variants) both dimensions unassessed as of source base. Excludes duplicate provenance Caller classes, stored call item, duplicate input/WS alias declarations, and SDK-only reserved keyword declarations. No whole-protocol or strict request all-field validity claim. Full workspace check required for expanded public union downstream compatibility, scoped native/lint/probe and freestanding actual invoke:
blood build wood.examples.responses_custom_tool_probe.wood_responses_custom_tool_probe -o target/responses-custom-tool.wasm --emit cdylib --target wasm32-unknown-unknown
wasmtime run --invoke wood_responses_custom_tool_probe target/responses-custom-tool.wasm
No compiler or root edits yet.
