# Native Chat sampling and output modality wire fields

Pinned official SDK 3b72e6a13e23e746405fd3fe0b30746cda2c5532:
https://github.com/openai/openai-python/blob/3b72e6a13e23e746405fd3fe0b30746cda2c5532/src/openai/types/chat/completion_create_params.py
blob aefc159a835aa8a448abc5e17b9a8f3e9bd82b83.
Chat logit_bias is Optional[Dict[str,int]] and modalities is
Optional[List[Literal["text","audio"]]]. Both present fields previously
used raw JSON/string list. Typed map preserves ordered arbitrary opaque
string keys, exact signed integer semantics with no floating-point
conversion, rejects duplicate/nonintegral/non-numeric map values and
out-of-i64 integers. Integral decimal/exponents are normalized on
re-encoding (same numeric semantics, not original lexeme fidelity).
Documented numeric interval is an optional explicit shape check; no
tokenizer, model interaction, sampling behavior, media generation, or
policy implementation. OutputModality exposes the two documented named
variants and Unknown raw string; absence/null/empty distinct.

Intentional typed source updates: raw logit_bias DOM users migrate through
LogitBias.from_value, modality string lists through OutputModality.from_wire
or named cases. Two existing request tests updated. Request source is based
on verified pending shared metadata overlay to preserve that field exactly.
No new generator changes; Chat codec is handwritten.
Four conditional canonical sites, six unassessed dimensions plus two prior
partial upgrades. Blood/native/WASM proof pending.

Verified exact candidate 5b8b56b6 (tree ee2db1bb), 5 frozen dependencies,
scoped/full workspace check pass, lint zero, uncached native 190/190.
Freestanding wasm32-unknown-unknown actual Wasmtime invoke returned 1,
zero imports, 467141 bytes (gzip 148968), SHA256
338470c82f72eee538be4bc71635e54c1e64f8a06924afd202843235e15b5ff6.
Actual merged ledger passes 4 sites / 8 dims (6 unassessed, 2 partial)
against 823 canonical targets. No source corrections; source snapshot
stable. Canonical shared Metadata field preserved from base.
