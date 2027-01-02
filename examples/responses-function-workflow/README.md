# Offline Responses two-request function workflow

This package uses Wood's public typed declarations and actual injected
Transport/StreamTransport services with deterministic local fixtures. No
provider credentials or external endpoints are required. The caller explicitly
supplies a fixed local result for the expected tool name and call identifier;
it is not a general automatic tool executor.

From the workspace root:

    blood check wood.examples.responses_function_workflow
    blood test wood.examples.responses_function_workflow --engine native

The test suite verifies exact first typed wire request, buffered response,
one-byte incremental SSE and pre-terminal frame witness, function fragment
collection, second typed continuation request with fixed result, final
response text and usage, and explicit malformed/unknown/truncated failures.

With the locked development dependencies installed:

    pnpm exec vitest run tests/reference/openai-responses-workflow.test.ts

That test drives the actual Vercel AI SDK adapter through a mocked Fetch.
Native wire expectations and SDK-specific request bodies are deliberately
separate. It includes explicit tool continuation and failure/no-retry
control without a provider or arbitrary execute callback. The SDK reference
is optional development tooling; the independent Blood/WASM package has
no mandatory JavaScript dependency.

See [.agents/logs/responses-function-workflow-20270102/README.md](../../.agents/logs/responses-function-workflow-20270102/README.md)
for pinned source provenance, verified commands and limitations.
