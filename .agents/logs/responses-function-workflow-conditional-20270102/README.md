# Capability completion: Responses fixed offline workflow

Source-only candidate; not compiled. Pinned official OpenAI Python SDK
3b72e6a13e23e746405fd3fe0b30746cda2c5532:
- response_function_tool_call.py, blob c51f68056113fadecd154f44ee220e381421349a
- response_input_item_param.py, blob f110a49a553ee62fdea1dde9c1ee21f82ed6544d

The first operation is a declaratively bound typed Responses function
declaration with an inert fixture name. Independently authored expected
wire bodies validate the POST and operation replay behavior. The test
transport returns either a buffered response or seven exact SSE JSON frames
split at every byte. The existing framing and native FunctionCollector
parse fragments, reconcile argument completion and final output, and observe
a complete frame before the terminal arrives. An explicitly supplied fixed
fixture result is included in a second typed operation, referencing the
first synthetic response and its exact call ID. A final native response
contains output text and independently checked usage (first 10+3=13,
second 15+2=17). Unknown call and truncated stream do not produce this
fixture continuation. No unknown name is executed, no generic dispatch
or runtime agent loop, no real service access, keys or tool calls.
All endpoints are synthetic fixture.invalid; native fixture layers are
the only transport implementations. Pure freestanding probe verifies
declarations, exact bodies, byte framing and full typed response decode;
native tests additionally exercise actual wood.req.Transport and
StreamTransport service boundaries.

Limitations: this is a reproducible external consumer example, not a
production orchestration/client abstraction. A single fixed known function
with empty arguments is intentionally used. Provider-native response and
GenMsg remain separate; no generalized tool execution, credential handling,
server state, real remote continuation, or automatic retry. No new schema
coverage claimed. Compiler validation and WASM execution pending.

## Actual native and portable verification
Exact main ada279e05ff2e1450bdbf283930fdb5c05a83184 tree
0b7953254e89644b9f7b566bb7f313541a6d62ba verified before overlay.
Blood 0.0.30 frozen 5; scoped check passed, lint 0 findings.
Native test suite 4/4 without verdict cache (buffered service, streaming
service, negative control and freestanding-compatible probe).
Actual Wasmtime invocation 1 and imports 0; raw818140 gzip245664 SHA256
647a8f7bcacad4fb4cadeaeaa3adcee8a9c572218ca4af7c942af56d54913fca.
Source snapshot verified unchanged through native + WASM; corrections
were only compiler-directed ownership/parentheses/try and unused effect.

## Independent SDK behavior reference
Existing locked development tooling, Node24.24.0 / ai7.1.23 /
@ai-sdk/openai4.0.145 / Vitest5.1.2 / TypeScript7.0.2. No dependency
changes. The provider adapter's actual source (responses/
openai-responses-api.ts and convert-to-openai-responses-input.ts)
was consulted. The test imports the actual SDK, injects a deterministic
mock Fetch, blocks global Fetch, uses only an inert fixture endpoint/key,
never registers execute functions, and explicitly supplies the fixed
result in the second request. Both exact SDK body objects are asserted,
the same call_id, function arguments fragments, input/output/total usage
and final text as Native are asserted, with separate HTTP503 no-retry
negative. SDK wire differences are expected: its first input is a user
content array, parameters is a JSON Schema, strict=false, tool_choice=auto;
its second request remains streamed rather than buffered. The SDK
requires created_at/model on created events; fixture includes them.
This is Vercel AI SDK behavioral reference, not byte-equality or a
claim of official OpenAI TypeScript SDK execution. Official SDK source
contracts are pinned and referenced above.

Actual TypeScript reference typecheck passed; scoped Vitest 2/2 passed.
No production system, credentials, real requests or arbitrary tool execution.
