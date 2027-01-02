# Interactions native step events

Expands the previously verified lifecycle schema to all seven JSON SSE
envelopes independently of framing (no SSE parsing, collection, replay,
tool execution, inference or network requests). The same typed Step union
is shared by step.start and lifecycle Snapshot.steps.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions),
matching [official wire examples](https://ai.google.dev/gemini-api/docs/streaming):

- `stepstart.py` blob `6e02667e2b559f67c2644f7c4a8caf173ec65bdc`;
  `stepdelta.py` blob `d3baf18cb4a485cf483407120c839f687c328b70`;
  `stepstop.py` blob `7e00d713f96c3337fc245571a187b8a2109fe8e2`.
  Required zero-based index; step.stop independently reports step_usage and
  usage. Step delta metadata has total_usage. No implicit aggregation.
- `step.py` 24 named variants; twenty-one typed here: user_input, model_output, function_call, function_result, thought, Google Search, URL context, File Search, Maps, MCP server tool, Tool Search, Retrieval and Processing call/result.
  `modeloutputstep.py` blob `d2e39a198b73b0269aa8924d9936fa2d896400ea`;
  `userinputstep.py` blob `366df2c3f7289dac1c2544a06257d26de6a1ff25`.
  Model output error is an opaque google.rpc.Status object, not an
  Interactions lifecycle fault. Unimplemented step types preserve full wire.
- Native Content text, image, audio, video and document (all five primary media variants):
  `textcontent.py` blob `9839cf79beaf2cb65b76b24aec6e8809635d4b99`.
  Native annotations remain opaque object arrays (not treated as text).
- Delta union `stepdeltadata.py` blob `c8107155ffbed996466ce86eb53b09477e82ecc3`:
  twenty-six typed of 29 named variants: text, arguments_delta, thought_signature,
  thought_summary, function_result, image, image_annotation_delta, audio, video, document, Google Search, URL context, File Search, Maps, MCP server tool, Tool Search, Retrieval and Processing call/result (see domain schema notes). The exact pinned wire key for arguments_delta's incremental
  string is `arguments`, not `arguments_delta`; a partial JSON string is
  accepted without parsing. Text is required, signature/arguments/summary
  content optional. Opaque future/unimplemented delta payloads round-trip.

The Event/Step/Content/Delta variant owns the discriminator; typed and opaque
variants cannot impersonate one another. Missing/null/empty preserved;
unknown fields retained locally and recursively. Structural decoding rejects
invalid known types, field duplicates and negative indexes, without
enforcing stream ordering or executing tool or continuation behavior.
