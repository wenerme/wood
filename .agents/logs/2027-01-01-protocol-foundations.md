# 2027-01-01: Native protocol foundations

Owner direction: established external contracts and reusable services are early priorities. ADR 0003 records the refined rule. Kept Wood-native packages independent of transport and provider clients.

- Wode reference pinned to 52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d. Inspected legacy API schema, generate-message wire union, adapters/router, newer wener-ai metadata registry, wener-common model/capability distinction.
- Compiler evidence: Blood 0.0.30, std.json.Value preserves number lexemes and ordered pairs. Doc strict surrogate validation; Doc.to_value is not lexically lossless. FieldPatch and Writer.field_patch preserve omission vs null; derive alone does not preserve unknowns.
- Actual native check and lint pass; 24 sibling tests passed with no failures. Independent compiled CLI/Python oracle: 35/35 synthetic fixtures (26 positive, 9 negative), including second-encode idempotence. Native typed service can be substituted using provide.
- Optional pinned Wode/Zod differential run: 35 cases, 31 acceptance matches, 4 explicitly recorded stricter Wood decisions, 0 unexpected. Node 24.24.0 and Zod 4.6.7 were used only for this disposable comparison.
- Actual Wasmtime 52.0.1 executed the WASI protocol example successfully, including metadata lookup, null/zero retention and open event round trip. Existing freestanding WASM retry export remains separate.
- No live provider, full official-schema validation, stream transport assembly, conversion adapter, credentials, routing or agent runtime. Remaining native wire families prioritized in docs/protocols.md.
