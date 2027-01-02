# Search service derived metadata refinements

Base 9670c866e5a7a2a722271e1009afdd1e0668f386. Source references:
- [Wode SearchServiceContract.ts](https://github.com/wenerme/wode/blob/52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d/packages/wener-common/src/service/search/SearchServiceContract.ts),
  blob e22f3dd4fb315641d01c0048f8425a728c2a93fd.
- [Blood std/json/schema.blood](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/std/json/schema.blood),
  blob 5201bddf697c303accda62c3609f9d391812fe32. Derive shares std.Json
  attributes, emits u64 minimum 0 but not its maximum, emits base schemas
  for refinements and nullable Option/FieldPatch.
- [Pinned std/text.blood](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/std/text.blood):
  trim means ASCII whitespace only, not ECMAScript String.trim or regex.

Keep Search's existing public Request/Response/Item fields. Operation.typed
still derives the actual codec field names, required fields and closed
request/open response policy. Refinements add only Wode domain
constraints to the emitted request schema: nonblank pattern matching
ECMAScript /\S/, limit minimum 1 and safe-integer maxima for both limit
and offset, same constants as Request.validate. Under the previous
ASCII trim predicate an all-NBSP or all-BOM query was incorrectly
admitted. The typed predicate now uses the exact ECMAScript whitespace
scalar set; deliberately does not include NEL, obsolete Mongolian vowel
separator or zero-width space. A non-whitespace scalar suffices.
The bounded Wood schema pattern subset already admits \S.

The output schema keeps DTO-derived required items and item.url, and
shares one small domain-specific optional-field table with the actual
raw response checks. It describes all already admitted known optional
text, numeric, object and string-list fields, narrows the accidentally
nullable title/summary FieldPatch projection, and does not close either
object or disallow unknown raw/supplier fields. No change to DTO fields,
typed projection, raw source ownership or admission policy; the table is
not reusable general serialization, runtime reflection or IDL.

Schema structural acceptance is not a guarantee of byte-level decoder,
budget or application behavior. For example JSON Schema accepts the
exact mathematical integer 1e0, while pinned u64 decoding refuses this
lexeme; duplicate member/invalid-number parsing is a separate boundary.
Schema validation of enormous inputs can fail with bounded work/pattern
limits, while direct Request.validate does not gain these new limits.
The CLI's existing 4096-byte query bound is likewise not a service
schema restriction. No additional request flags or provider networking.

Independent importing example uses typed construction, describe,
instance metadata, invoke_typed and raw dynamic invoke on the same
explicit replaceable local Engine; schema output matches the actual
local result. The test also compares known raw response admission
(including retained score lexical form and unknown extensions) with
metadata for valid and invalid cases. Intentional decoder lexical
difference is independently asserted. No HTTP or real credentials.

Verified actual Blood 0.0.30 (#b47e811c): isolated workspace using
unmodified wood.json, wood.jsonschema and wood.service from exact base;
max one compiler job, verdict cache disabled. Check passed, lint zero
findings. Native 5/5 (existing two Search tests, three independent
importer tests), including 15 typed/schema request boundaries, explicit
lexical integer divergence, 15 raw/schema output admission cases, and
the real described operation's independent typed and dynamic invocation.
Separately executed Node's native ECMAScript regexp /\S/ and safe integer
predicate over all 15 literal input goldens: 15/15 independent agreement.
Compiler required an explicit query.clone() to move from borrowed Engine
request to owned result; no runtime ownership workaround. No WASM rebuild
performed in this scoped native verification.
