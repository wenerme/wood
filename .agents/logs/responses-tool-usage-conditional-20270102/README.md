# Native Responses hosted tool usage accounting

Pinned official SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/responses/response.py
blob e8855f143d4fc356b5e09e25486174bb35511041.
ToolUsage has required ImageGen and WebSearch records; image aggregate
has required input_tokens/input_tokens_details/output_tokens/total_tokens
and nullable optional cached_tokens/cached_tokens_details/output_tokens_details.
Input and output token details each define required image_tokens/text_tokens
and are represented by one native ImageTokenDetails with direction carried
by the owning field. Cache breakdown is distinct, required cached_image_tokens/
cached_text_tokens. WebSearch num_requests is provider-reported billable
search count, not total interactions. No pricing, cost inference, or summation.

Response.tool_usage is optional/nullable typed ToolUsage. Missing/null/zero
and unknown tool-family or nested extensions persist, all numeric fields use
existing exact u64 count semantics without floating point. Known malformed
required fields and duplicate known fields reject structural decoding. No
media generation, search, billing, provider actions or interpretation.
Base Usage remains independent. Existing raw compatibility wrapper unchanged.
Conditional coverage covers explicitly tested 23 SDK sites (five canonical
DTOs across six SDK declaration names and associated fields), 46 dimensions.
No compiler yet.
