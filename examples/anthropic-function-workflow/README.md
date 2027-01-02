# Offline Anthropic Messages two-turn workflow

This independent Blood package constructs a native Messages request and
executes a declarative operation with explicit fixture-only Transport and
StreamTransport layers. Incremental native event collection reconstructs
the function-use record; the caller supplies one fixed deterministic
result and uses the native assistant replay projection for the next typed
request. Exact headers, request bodies, call identifiers, final response
and usage are independently checked. No tool executor or real provider
request is installed.

In the pinned workspace:

    blood check wood.examples.anthropic_function_workflow
    blood test wood.examples.anthropic_function_workflow --engine native
    just wasm --artifact anthropic-function-workflow

The native negative controls reject truncation, unknown fixture tools and
HTTP errors. No automatic retry is performed. The separate SDK reference
uses deterministic local mocked Fetch; see the verified provenance and
wire distinctions in the [workflow receipt](../../.agents/logs/anthropic-function-workflow-20270102/README.md).
