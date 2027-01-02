# Responses custom-tool-input notifications

Reconstructed source-only on main 0edb866b32b92b26197c990cb387109fe955c32a after scratch reset; pinned official openai-python 3b72e6a13e23e746405fd3fe0b30746cda2c5532 actual sources previously inspected:
- response_custom_tool_call_input_delta_event.py blob 7b03cf33f364314621224fdbbdb5678a2f607780
- response_custom_tool_call_input_done_event.py blob ab4443bb0539441662399ff6a19736341d651fb7

Both events expose item_id/output_index/sequence_number. Delta requires delta; done requires input, complete snapshot not an additional fragment. Inert provider strings, no tool execution, interpretation, parsing into executable structure, or external calls. The opposite-direction field remains extension rather than typed; extension roundtrips nested exact numeric and duplicate unknown members. Tests directly construct each native variant and aggregate route, compare independent expected bytes, check exact coordinates, direction-specific malformed fields and legacy function collection remains opaque. Existing external probe expanded. Static 46 typed/13 opaque of pinned 59 tags. No credit for opaque. 16 unique candidate sites (2 declarations, 10 fields, 2 literal variants, 2 aggregate union variants) conditional on actual verification. No compiler or root writes.
