# Interactions function tool contracts

Continues Gemini Interactions native schemas, not tool execution, automatic
call matching, stream aggregation or request construction. Function declaration,
call, result and result delta use their actual protocol contracts.

Pinned Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
`function.py` blob `debd33d56664b16312a2abb1c4b8526d9602501e`,
`functioncallstep.py` blob `b72ac5e0ba2ee3e098cfc468c037f07c44c2d2c6`,
`functionresultstep.py` blob `4055149dda9e3941ae07fd25068fe298aa030365`,
`functionresultdelta.py` blob `acc798efdccdcef6d861de21d519e0fde3c9c1ab`,
`functionresultsubcontent.py` blob `0eee7145b49d8d4a29f35034353e68a765af03da`.

[Official streaming guide](https://ai.google.dev/gemini-api/docs/streaming)
confirms step.start includes call id, name and an initial (often empty)
argument object, with separate string arguments_delta fragments. A subsequent
function_result step references call_id and contains result; a result delta
does not carry a required call_id, because the enclosing indexed step binds
it. Existing formerly opaque sparse function_call fixtures are now valid
complete protocol examples; malformed known calls fail structurally.

FunctionResult and FunctionResultDelta share ResultValue's three wire
alternatives (object, ordered subcontent array, string). The native
subcontent union includes six known variants: text/document/function/image/
audio/video. Text, image and function declaration are typed; the existing Content
union preserves other media and future variants explicitly opaque. No
automatic decoding of string result as JSON, no erasure of arbitrary object
properties, no conversion to a lowest-common-denominator content type.

Function definition implements all five fields (`defer_loading`,
`description`, `name`, `parameters`, `short_description`) plus fixed
discriminator. Provider parameters is Any (JSON Schema subset); canonical
DOM retained. Optional typed authoring/projection uses existing
wood.jsonschema.Schema and does not imply provider keyword validation.
Unknown field duplicates/number lexemes retained; missing/null/empty and false
remain distinct. Missing required IDs, malformed arguments/results, or
opaque values impersonating known typed variants fail explicitly.

Coverage: 7/7 pinned SSE event envelopes, 5/23 native Step variants,
7/29 Delta variants, 3/6 function-result subcontent variants, one function
declaration variant. Remaining untyped contracts preserved, not claimed.
