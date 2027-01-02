# Interactions model create request

Native model-specific create request schema, not a provider client, HTTP
operation, request execution, tool invocation, media generation, policy
engine or credential handling. Model IDs are open strings; no model
eligibility, background processing, cache, webhook or continuation behavior
takes place.

Pinned Python GenAI 3.12.0
[`bbd1aae3`](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- createmodelinteraction.py d0fb05d7af882bbb11810241e968ab54a217ea52
  (22 declared root fields).
- interactionsinput.py 3aeded6d6bd89bbf7c53de80b786586f03fd36bf
  (string, Content object, step array or content array; SDK declines known
  sibling discriminators).
- generationconfig.py abcf0076eecd7f1ec746a5eaeafb5fa3b8bce983
  (15 fields), toolchoiceconfig.py 5f9f85dced1845db92eca2dfc92b6ffbed4bece4,
  thinkinglevel.py 451e31782c43a93dcfcbdf8a9113deeb88dd4bf1 and
  thinkingsummaries.py 9e3877e491b454456b3f0a0cdde4340e90dbc434.
- requestcachecontrol.py e769f574a840c2edcbac7a70327f17305289aab7,
  inputmode.py bf926b5d7161288204909cc5551f9b85ef3f5489,
  servicetier.py 8824ba9bebf1e11f281ede5f0a34a3b2def42f4f.
- responseformat.py 9734d0216164afbbd2fb5829765febcf7c35b251,
  textresponseformat.py c966ca3da720b98e40fd61502699529c74911426,
  webhookconfig.py ba2b28ec063e08ac1d5fa5e02250263efff13e40,
  safetysetting.py 9cbf147642d63de9f8c94c8071c89f3a2779b18b.

All 22 root fields are represented (model required, rest optional).
Native Input shares typed Step and Content unions: a known-step object
cannot be used as the single-content form, mixed known sibling arrays
are rejected; ambiguous empty/future-only arrays remain unclassified wire
items instead of inventing a semantic branch. Explicit caller-built step
or content arrays encode canonically even when empty. GenerationConfig
represents all 15 fields, nine typed common controls (token limit, signed
seed, stop sequences, function argument streaming, exact temperature/top_p,
thinking controls, tool choice). Six complex audio/image/proactivity/speech/
transcription/video config objects/lists retain their native shape but nested
fields remain opaque. Typed numeric construction uses existing finite f64
helper; decoded numeric lexemes remain exact.

Cache control preserves string vs object forms and optionality; response
format supports single or list and typed text format, other media/schema
dictionary forms remain opaque. JSON Schema projection is optional and
does not establish provider subset validation. Environment declaration
object and safety-setting entries remain opaque; environment reference,
ordered string labels and webhook metadata typed. InputMode/ServiceTier
use open strings (tolerant wire decoding, no provider validity guarantee).
No transport implementation, agent create or full unary response yet.
Inventory keeps root field presence separate from nested field typing and
24/24 Step, 29/29 Delta, 10/10 ToolDefinition discriminators.
