# Anthropic system text and cache direction

Pinned provider SDK d95e7cfb36b3e0096bb969283ec6e069e849c8b1:
- text_block.py blob 44e450e5964c044b6356379d4f13bdb989b491ca
- text_block_param.py b34ff8f911a0c5dcac7cbc571f9b4f7ee7ebbe11
- system_message_param.py a6a9bf90af3d5e7a0c4672ea62d35e87b90a3653
- user_message_param.py a80917e6d1f87bde46cb739709ac4f04c1351f9f
- assistant_message_param.py be051b8c7650effd49224edd85036b44b8089f8a
- message_param.py bb28c9a3e525e0c56d55b6243828ff451543f4b4
- message_create_params.py d6060d403b12c35f74a335a5bd05bee87cc11eb0
- message_count_tokens_params.py 47ed3f98472d818f4f39f09d5d57e1d1a3e1e470
(Source URLs: https://github.com/anthropics/anthropic-sdk-python/blob/d95e7cfb36b3e0096bb969283ec6e069e849c8b1/src/anthropic/types/ plus each filename.)

Canonical TextBlock cache control is typed rather than DOM; input-only cache
metadata remains tolerantly forwarded in response and explicit strict checks
distinguish directions. Existing constructors continue working; source migration
for assigning raw cache control is CacheControl.from_value or typed variants.
Existing Content.Blocks broad construction remains, and mixed arrays stay
broad on decode; canonical documented all-text arrays decode to the new
Content.TextBlocks variant. Consumers pattern-matching previous all-text
Content.Blocks should now handle TextBlocks too. This is an intentional
read-shape adjustment with no wire semantics change, not a parallel DTO.
MessageParam system constructors enforce text-only construction; opt-in
validation catches legacy system non-text blocks, unknown roles remain open.
No role-based policy, tool execution, or provider requests.
Coverage is conditional pending actual compiler/native/external Wasmtime.
