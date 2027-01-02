# Dashboard API detection proof (verified offline candidate)

Reference: Wode-gf-cli pinned cd7258a8c5ca3d2820777d24cd50399746dad37c,
src/dashboard/versions.ts d51555b80dc2097806ac4b30477e01c22ad73e33,
src/dashboard/model.ts 30142991f04508acdcbff9ae557e34036c32a9a8 and
src/client.ts e02333165662dde54ec0e882594ecf826c872e79. Review the existing
grafana-reference.md for broader adapter lessons.

Official Grafana v13.4
[Dashboard HTTP API](https://grafana.com/docs/grafana/latest/developer-resources/api-reference/http-api/dashboard/)
(reviewed 2027-01-02): stable v1/v2 and older v0alpha1, v1beta1,
v2alpha1, v2beta1; resource representations can be converted on reads.
A true conversion.failed flag marks an invalid spec; storedVersion gives
the reported stored version. The
[API structure](https://grafana.com/docs/grafana/latest/developer-resources/api-reference/http-api/apis/)
distinguishes metadata.name (URL identity) from metadata.uid.
[Upstream bug report #124675](https://github.com/grafana/grafana/issues/124675)
describes misreported storedVersion in affected server builds. Therefore
this proof treats a reported storage version as evidence, not verified
physical storage. Absence of conversion metadata isn't proof of storage
either; Wode inferred native version from it, whereas this classifier
permits using current read view without asserting native storage.

Pure package wood.api.grafana.dashboard, depends only on wood.api.wire,
no host caps. Exact representation version and reported storage evidence
are independent. v1-shaped resource API is not the historical classic
HTTP path. Conversion errors, unknown storage versions, malformed
metadata, response identity mismatch and wrong representation cannot
cause automatic fallback. A 404 maps to Missing only when the caller
has independent proof of endpoint availability scoped to namespace and
principal; otherwise ambiguous (or independently known unavailable).
This is not a claim that an access-hidden resource cannot exist, nor
server-global capability discovery. Non-200/404 HTTP status is retained
as a rejected read; no redirect, retry or auth handling.

The original DOM remains owned by the caller, no loss claims or
round-trip assumptions. Strict selected metadata rejects duplicates.
Unknown extension data is not interpreted or thrown away. Spec object
presence is checked on successful reads only; not full spec validation.
Conversion error bodies can contain arbitrary text: no error body is
included in the classifier's diagnostic. Explicit selections are only
read targets, and do not assert availability. Auto never chooses
any other read target. A mismatch, including both known versions from
the same family, requires explicit selection; no silent downgrade.

Writes, optimistic precondition checks, conversion of actual spec,
HTTP client, discovery calls, transport and authenticated live
verification are outside scope. Never infer authorization or safety
to write from this classifier.

## Verified proof

Exact base 39a87e8290d2ca604e54fa26fbe88c8887df5fe1; standalone
workspace copied its unmodified wood.json and wood.api.wire packages,
added the above package and an independent importing example.
Pinned Blood 0.0.30 (#b47e811c); check passes, lint zero findings,
uncached native 7/7 (six classifier tests plus importing example).
Freestanding wasm32-unknown-unknown cdylib 165,076 bytes, zero imports;
Wasmtime v52.0.1 invoked wood_grafana_dashboard_smoke and returned 1.
No real server requests. This only verifies the synthetic input,
response metadata and selection policy, not Grafana server behavior.

Registry row for integration (not applied here):

    grafana|grafana-dashboard|wood.examples.grafana_dashboard_wasm.wood_grafana_dashboard_smoke|freestanding|wood_grafana_dashboard_smoke|-:1
