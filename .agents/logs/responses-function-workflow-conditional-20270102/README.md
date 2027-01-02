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
