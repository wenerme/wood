# M5–M6 integration

- Native wire schemas: add representative OpenAI Embeddings and Jina Rerank.
- Keep Response.id presence, Anthropic/Gemini native-to-normalized projections, Chat choices and incremental tool arguments, Responses lifecycle, unknown/opaque structures, explicit loss policy and blocking unsupported conversions. Standalone OpenAI operations remain the main route; optional stateful WeCom client is independent.
- Pinned Blood 0.0.30, Clang 19.1.7, Wasmtime 52.0.1: just ci succeeded: frozen dependency resolution, boundary and external internal-package refusal tests, check, lint zero, native CLI, 35/35 independent Python fixture checks, five freestanding and one WASI examples executed. Separate BLOOD_NO_VERDICT_CACHE=1 just test executed 93/93, zero failures.
- just size baseline 20 actual native/WASM cases, with warm byte equality and real entry edit executions; recheck four native and two WASM cases, reports and package snapshot hashes in docs/measurements. No host imports for the freestanding cases. No benchmark for HTTP or TLS until actual implementations exist.
- Remaining: broad wire corpus, Gemini outbound, tool/reasoning conversion, host HTTP and asynchronous streaming, complete JSON Schema validation, browser host integration. No claim of exhaustive provider compatibility or full JSON Schema compliance.
