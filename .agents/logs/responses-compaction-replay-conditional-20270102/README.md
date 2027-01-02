# Native Responses compaction record/replay/trigger

Pinned official Python SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_compaction_item.py blob c69f01b4b7c22885ea622bad19c99f2ec0a1dd05
- response_compaction_item_param_param.py blob 87cd0f7e6a7f012f753af1d06e994f7f592cd78d
- response_input_item_param.py blob f110a49a553ee62fdea1dde9c1ee21f82ed6544d (CompactionTrigger and input union)
- response_output_item.py blob cffcf729e0e519776e4ea7af594c33e9f12501df
URLs: https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/ plus filenames.

The existing CompactionItem output DTO was restricted to special /compact
envelopes. It now also appears in ordinary Responses output/item events.
Special CompactionOutputItem API remains intact. Input replay has its own
native optional-nullable ID type plus required opaque encrypted text;
output required ID remains enforced. Output metadata created_by and unknown
extensions are preserved as opaque extensions during same-protocol replay,
without claiming they constitute documented request fields. The explicit
input-only trigger accepts optional/nullable ID and opt-in shape validation
checks final position; tolerant wire forwarding remains independent.
Nothing decrypts, compacts, executes, sends or interprets the content.
Typed construction/read tests and external probe have not yet been compiled.
Coverage excludes repeated SDK aliases, untested context-input and returned
input unions, and no generic opaque forwarding is counted.
