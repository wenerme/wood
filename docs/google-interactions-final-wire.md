# Interactions final native Step and Delta discriminator coverage

Completes the last three native Step and last three Delta discriminators:
system_input, code_execution_call/result and text_annotation_delta. Native
wire observations only: no runtime registration, tool execution, interpreter,
code compilation, provider calls, network requests, retrieval, speech/audio
synthesis, URL or file access. Code text, status and signatures are inert
literal metadata.

Pinned Google Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):

* codeexecutioncallstep.py 5c2fc7ad09bc00ef6b3cbba60a256cf343fbd8e2;
  codeexecutioncallarguments.py 74a00229361bbfad17c142346d3f4ed29f61003d;
  codeexecutioncalldelta.py 88aab0f2df31f443635026ad7e3cef25ffb6e68a.
  Required arguments object (optional code text, open python/bash language).
  Full step adds required id, both optional signature.
* codeexecutionresultstep.py d984b4436dfb5b4d540f56a6ba76cee07bb863e2;
  codeexecutionresultdelta.py 291238ce2f6df4702ecfb7b740360e7a9149d44a.
  Full result requires call_id and string or ordinary Content array.
  Result delta requires string instead (no array/object). Both preserve
  optional is_error/signature; no interpretation of code, result or status.
* systeminputstep.py 124e63f0022c4569520d8019dbf726b3adedb077;
  tool.py 720e6012f270f9cd1a8367e8e8d4cc496dc2ddf4.
  Native SystemInput has optional added_tools, content, removed_tools.
  ToolDefinition originally implemented function declaration; the later
  declaration slice covers seven of ten native variants and preserves remaining
  three known and future variants as explicit opaque wire data. No runtime changes or instruction interpretation.
* annotation.py 557141491cb8b666192f87103e38b761b3f71d97;
  textannotationdelta.py 7b282a6defbf7ee93b2c30eaccc45ac7c6d7ee0a.
  Full TextContent and streamed annotation delta share six typed variants:
  audio_timing (0c57b753d07b3ee1f9b21a9fe75f7007e9f8cb70),
  file_citation (879a348ac49d45c528c46d4c977e29d176468ea3),
  place_citation (625cbc72ad73d92d4df7ab009f85c6e9100130ce),
  speech_metadata (b9a14b739308d13dda364469b56557dd742bc1b0),
  url_citation (ebba19e0f94ad6fb1fcf7d20940f2bc3b4033eb5),
  word_info (6ea205be86fed57d2f5627fc6022aff83388732e).
  Byte indexes are retained as nonnegative integers, offsets as literal
  duration strings, file metadata as arbitrary object, nested reviews
  reuse existing ReviewSnippet. No automatic citation fetching or offset
  normalization. Unknown annotations remain opaque, not promoted as known.

Coverage inventory `fixtures/schema-inventory/google-interactions-wire.json`
records **24/24 Step**, **29/29 Delta**, 7/7 SSE JSON envelopes. Also 5/5
ordinary Content, 6/6 function result subcontent, 6/6 text annotations,
2/2 image annotations, 2/2 completed thought summary content variants.
These are named discriminator contracts, not complete API coverage;
nested native Tool declaration union is now 7/10 typed, and full unary
request/response and stream transport/collection remain separate milestones.
