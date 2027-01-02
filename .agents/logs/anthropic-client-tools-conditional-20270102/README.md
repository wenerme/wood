# Anthropic native versioned client tool declarations

Actual pinned official anthropic-sdk-python d95e7cfb36b3e0096bb969283ec6e069e849c8b1 sources:
- tool_bash_20250124_param.py blob 0d11cda97b07abf074217598ee3e67cc76e12d26
- tool_text_editor_20250124_param.py c87422ffc591b860eb3083739716ef320a0fb80d
- tool_text_editor_20250429_param.py e51f7bb321c6c133500c4d9cdf0b45fbda0ea537
- tool_text_editor_20250728_param.py 5f746502cf50f2497d3c8542e6a255c190624ff3
- tool_union_param.py ea89cd4ce6887d3c559992baa6ae127532c37196

Only protocol declaration DTOs. No shell, editing, file access, orchestration or tool execution. Known type/version pairs map to exact provider name literals, 20250124 uses str_replace_editor, later versions str_replace_based_edit_tool. ClientToolOptions composes shared fields with existing caller/cache/examples codec functions. Latest editor owns nullable optional exact nonnegative max_characters; older versions preserve same field as extension (without interpreting) and reject invalid typed cross-version construction. All fields support canonical JSON construction/read/modification, omission, null and unknown extensions; future tool types remain opaque, cannot force known tags opaque to bypass typed validation. Existing Memory/Wait and results are not altered.

Direct typed construction and independent golden for every version with each allowed caller and all optional declared fields, request roundtrip, strict known-malformed and cross-version unknown handling. External importer. Actual canonical target_ids and evidence_exists passed. 61 new conditional sites (4 decl,29 fields,28 variants) all previous dimensions unassessed. No runtime semantics or whole ToolUnion coverage claim. No compiler/root edits yet.
