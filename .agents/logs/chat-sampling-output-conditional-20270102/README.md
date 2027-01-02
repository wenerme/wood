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
