# Anthropic native tool use metadata

Pinned source:
- [response](https://github.com/anthropics/anthropic-sdk-python/blob/d95e7cfb36b3e0096bb969283ec6e069e849c8b1/src/anthropic/types/tool_use_block.py) blob 5552bdd91c9c7aa3d0fd0f3a87433642508b64
- [replay Param](https://github.com/anthropics/anthropic-sdk-python/blob/d95e7cfb36b3e0096bb969283ec6e069e849c8b1/src/anthropic/types/tool_use_block_param.py) blob bdc7d1c15ca97d5b6b4df21f9af4afc3f7d87dc0

The response has required object input, type/name/id, nullable caller/toolset_name.
The replay Param has object input, optional non-null caller, nullable cache
and toolset_name. Existing tolerant sparse/non-object input is preserved in
normal wire parsing. Strict direction checks are explicit. Canonical typed
caller and cache replace previously raw object fields, using established
native DTOs and open variants. Known malformed nested fields now fail
structural decode; unknown discriminator values and nested extensions survive.
Potential source API migration: callers previously assigning raw JSON to
caller/cache now use InvocationCaller/CacheControl.from_value or typed values.
Source search found no such external assignment. Full workspace check still
required, as are native uncached tests and actual freestanding probe.
No tool invocation, command execution, remote actions or provider calls.

Coverage proposal is conditional until native/check/lint/WASM actual verification.
