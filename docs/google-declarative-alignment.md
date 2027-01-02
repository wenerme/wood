# Declarative First: native Google route composition

The official @google/genai 3.12.0 offline reference establishes a host base
plus version path for both GenerateContent and Interactions. Bare model IDs
and native models/{id} bind the same Developer API route. Existing
prepare_generate keeps its explicit versioned-base/native-resource contract;
prepare_generate_versioned adds a declaration-owned API version path and
accepts the SDK-observed bare ID or native model resource, without inventing
Vertex aliases. Both bind typed body data; neither creates a client,
performs requests, reads credentials, or infers providers. Generic request
escape hatches remain independent.

GenerateContent typed JSON composition now explicitly sets content-type
rather than allowing an inherited unrelated media type to misdescribe the
body; existing alt=sse mode handling is shared. Interactions create explicitly
removes inherited GET-only stream/cursor parameters so its body stream
selection cannot conflict with reused request defaults. GET keeps explicit
false values in query. Other query/header values remain caller-controlled.

The pinned Interactions SDK unary create/get fixture captures exact
method/path, body, query, and selected headers through injected mock Fetch
with global Fetch disabled. SDK output_text and other convenience state
remain distinct from native typed resource; the native replay reads steps
and usage and does not synthesize SDK convenience fields.

Run optional pnpm exec vitest run --config vitest.config.ts tests/reference/google-interactions-declaration.test.ts
and node tests/reference/google-interactions-replay.ts for regeneration.
Native test package: wood.api.google.operations.
