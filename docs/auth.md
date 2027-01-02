# Open credential values and sources

`wood.auth` is a portable, capability-free package for small common
credential data, not an authentication framework.

- `BearerToken.new(text)` owns an ordinary string. Provider-native
  validation and application remain at the provider boundary.
- `AccessKey.new(id, secret)` preserves the pair as one coherent value.
  Temporary session tokens, region, app/corporate identifiers and other
  provider-specific fields belong to the relevant provider contract.
- `reveal`, `reveal_id` and `reveal_secret` deliberately borrow values
  at the application/provider boundary. Normal Show is fixed redacted text,
  including nested Option display. No unrestricted JSON encoder or
  uniform credentials union is introduced. Ordinary strings are not secure
  memory and do not promise zeroization.

The common OpenAI use remains simple:

```blood
let endpoint = wood.api.openai.client.Endpoint.new("https://fixture.example/v1")?
let endpoint = wood.api.openai.client.Endpoint.with_bearer(move endpoint, "fixture-only")?
```

A caller that independently owns a typed token can alternatively move
`wood.auth.BearerToken.new("fixture-only")` into
`Endpoint.with_bearer_token`. Both routes validate TLS and token format
before constructing an authenticated endpoint; the actual header is
added only to the final execution copy after destination admission.

For WeCom, [the managed credential source](../pkg/api/wecom/client/README.md)
is a concrete named Blood service keyed by explicit application binding.
Static credentials retain a small caller-owned cache; external token
providers do not need to expose CorpSecret or configure an unrelated
Clock. The source owns persistence, expiry and rotation. A valid API
call resolves one coherent source value, and request errors do not
implicitly retry, invalidate another account, or leak credentials.

The independent [auth example](../examples/auth-data-probe/main.blood) and
[managed WeCom example](../examples/wecom-managed/main.blood) use synthetic
values and mock transports. No network credential broker or actual provider
authentication is necessary for their tests.

See [ADR 0017](../.agents/adr/0017-well-known-types-and-credential-boundaries.md)
and the [verified compiler probes](../.agents/logs/credential-foundations-20270102/provider-probes/design.md)
for the reasoning against a mandatory generic ValueHolder, cache framework
or runtime registry. Provider-specific request and compatibility logic
remains reusable without exposing raw secrets through diagnostics.
