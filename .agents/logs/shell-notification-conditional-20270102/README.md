# Responses shell notification wire metadata
Source-only candidate following verified MCP dispatcher. Official pinned openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532 files inspected:
- response_shell_call_command_added_event.py blob 6318d2ffcc1734b8dab9c7e05d6f797e7a718a0e
- response_shell_call_command_delta_event.py blob 541bcf08a2160524e6e7199ea8affc14b04f530b
- response_shell_call_command_done_event.py blob 8cd667bdcfb8feae4020b6b538b7643ffdfbb792
- response_shell_call_output_content_delta_event.py blob 1bcf7fdb32c1a214607d63407b036dc4a7570469
- response_shell_call_output_content_done_event.py blob d67f61d67769d16e781b0bf402d1a191da96d74b

Command notifications omit item_id in pinned schema, preserve command_index/output_index/sequence_number; delta-only nullable obfuscation. Output notifications additionally require item_id and use nested optional nullable channel fragments or full output list. Output content includes required stdout/stderr, nullable created_by and exit/timeout observed outcomes with signed exact i64 exit code. Unknown typed-extension fields and future outcome tags retained, known-tag opaque bypass rejected. All values are inert reported metadata. No process/shell execution, authorization, reconstruction, tool dispatch or workflow implementation. Independent canonical fixture for each tag plus explicit nested construction and exact directional field checks, optionality, malformed fields, opaque extensions and legacy function collector remains narrow.

Static native dispatcher coverage now 59/59 pinned tags, not complete schema coverage or live execution. Proposed 61 new sites (10 declarations,37 fields,14 variants) conditional on actual verification. Aggregate alias variant typed-read 59/59 after verified MCP and this slice integrated, typed-construct only 24/59 based on independently verified direct fixtures; aggregate declaration status left for root assessment separately. Future unknown tags remain opaque. No compiler or root edits.
