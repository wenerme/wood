# Ordinary URI path ergonomics

Base b7335c5, candidate9d6382d + exact typed test-only correction d20ec2b.
Actual scoped compiler check/lint0, Native30/30 (req, native HTTP,
OpenAI/WeCom boundary and external consumer). Bounded RFC3986 pchar and
existing percent escapes preserve raw/encoded distinctions; Unicode
canonically encoded. Reject decoded dot segments, encoded separators,
controls, repeated escape ambiguity and invalid UTF-8. Named Operation
path binding is unchanged. Explicit origin inheritance and provider auth
rules preserved. Uses pinned std.url decode_segment/next_param, not
WHATWG path normalization for API-relative paths. Freestanding independent
consumer SHA256 34c06cc5c13235e1c15a9ab947c2833cd95edcf9a25c0aba6c2c399fd6a71ee1,
zero imports, actual Node and Wasmtime return1. No external requests.
