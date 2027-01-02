# Interactions image and video configuration

Native image configuration has five documented fields and video has one.
The image configuration is deprecated upstream, but its wire contract
remains represented. All six open enum fields retain future wire values,
including all documented aspect ratios and sizes. Missing, null and unknown
fields remain distinct. Configuration metadata is inert; no media generation,
editing, provider invocation or policy enforcement occurs. Do not infer
provider capabilities or eligibility from a decoded selector.

Pinned Python GenAI 3.12.0 revision
[bbd1aae3](https://github.com/googleapis/python-genai/tree/bbd1aae3a03a89c1aa1e3aaf3db0f2d30a68cf1e/google/genai/_gaos/types/interactions):
- imageconfig.py aeb664483e1cadf9dd87366dbbb802804a636223.
- videoconfig.py 9a2f92e911e0b4f659366e608a46f7759fdba8cb.

ModelGenerationConfig now has 15/15 directly typed root fields with the six
previously opaque configuration branches replaced by typed DTOs. This
counts root field representation, not complete provider/endpoint validation
or exhaustive all-nested API coverage. No default values or deprecated-field
normalization are synthesized. Existing response formats, environment and
safety declarations retain their separately documented partial coverage.
