# Anthropic memory and wait tool declarations
Actual pinned official anthropic-sdk-python d95e7cfb36b3e0096bb969283ec6e069e849c8b1 source:
- memory_tool_20250818_param.py blob a8bcd6307e15271abb6708ebc7414186c915f818
- wait_tool_20261101_param.py blob 651bb2cbf5485a9c8bd9b3a89858489aaa696d75
- tool_union_param.py blob ea89cd4ce6887d3c559992baa6ae127532c37196
- tool_param.py blob 71622bbac25918aec2c1e4b59a28b30e83ef5683

Provider-native declaration data only. Memory known literal pairs with caller/cache/defer_loading/input_examples/strict shape; wait literal pair with cache and exact optional nonnegative duration. No runtime memory storage, no wait scheduled, no provider tool dispatched, no external requests. String and object fields retain unknowns and absent/null/falsy values, with strict known literal pair and integer checks. Shared existing declared ToolCaller, CacheControl and tool_examples codecs; one shared emitter extraction from CustomTool avoids duplicate implementations. Request ToolDeclaration adds typed known variants and rejects same-known-tag opaque bypass; future versions remain opaque. Inert typed replay fixture shows declaration stays stable with running and later completed results using existing ToolResultBlockParam and ToolUseBlock; no claim of runtime validity or scheduling.

Direct request construction, independent canonical golden values, typed read of every pinned field and caller alternative, malformed/unknown extension cases, portable importer. Actual repository canonical target_ids and evidence_exists validated. 23 new conditional unique sites (2 declarations,11 fields,10 variants) both dimensions; no count for already existing result status workflow fields. Whole workspace check required for public union expansion; scope native and freestanding actual invoke.
No compiler or root edits.
