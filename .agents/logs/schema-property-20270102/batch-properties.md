# Batch property authoring

Based on verified child-access overlay (exact 6f11a66 plus its
Schema.property/items/definition and three consumer migrations).
This additive delta does not replace that accessor source.

Search's request/response metadata, service-window page bounds, and
woctl retry configuration each edit multiple children of a derived
properties map. Previously they repeated the entire schema clone and
admission after each child. The new small Schema.with_properties
accepts a vector of owned name/schema pairs and edits one selected map
then performs one final with_keyword admission. Existing single-property
builder remains unchanged, and required/additionalProperties are not
inferred or rewritten. Existing positions stay fixed, new names append
in change order; duplicate update names are rejected as ambiguous
rather than silently applying last-wins. An empty batch is explicitly
a no-op even for Boolean schema or an otherwise carried malformed
properties keyword; nonempty batch still rejects malformed maps.
No claims of zero-copy, asymptotic improvement or measured speedup.

All three actual consumers build the same derived child constraints
from the original schema and submit them in one batch. Native goldens
must be byte-identical to the pre-refinement access migrations. The
tests compare batch with sequential single-property edits, explicit
independent order/numeric lexical goldens, malformed/empty/duplicate
controls and pinned JSON Schema Test Suite
[properties.json rev 8f7e745](https://github.com/json-schema-org/JSON-Schema-Test-Suite/blob/8f7e745/validation/tests/properties.json)
blob 164069b77544c3c523926ca6ee5e953cadac89f5 Boolean property group
(plus two explicit nonobject controls). Existing suite license applies.
No evaluator feature expansion, no reinterpretation of provider
restrictions or full compliance claim.

Verified actual scoped compiler below.

Actual verification in the 14-package isolated child-access dependency
workspace, exact 6f11a669 plus previously verified child-access overlay
and this explicit six-path delta. Blood 0.0.30 (#b47e811c), BLOOD_JOBS=1,
BLOOD_NO_VERDICT_CACHE=1: check passed, lint zero findings, native
287/287 across wood.jsonschema, wood.service.search,
wood.examples.search_schema_contract, wood.examples.service_window,
common.woctl (284 previous tests plus three new batch groups). Python
jsonschema 4.26.0 independently verified all six Boolean/nonobject
outcomes. Exact previously authored service-window schema and retry
bounds tests, typed Search schema and output parity passed unchanged.
No new WASM run or performance claim for this scoped verification.
