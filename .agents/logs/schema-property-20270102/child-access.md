# Typed child schema accessors

Base 6f11a669d2499cfb228b128532c820e6b066709e. Existing three real
consumers Search metadata refinements, service-window bounds and woctl
retry configuration repeated the same pattern: clone the entire
properties DOM, select one field, then re-admit that selected child.
Add small Schema.property(name), Schema.definition(name), and Schema.items()
counterparts to the existing builder methods. A selected child is cloned
once; its underlying DOM has already passed admission when the parent
Schema was constructed. Only the local schema shape (object or Boolean)
is checked. Missing mapping/child is None; explicit Boolean schema is
Some, malformed mappings or null/non-schema children fail distinctly.
No external retrieval, $ref resolution, schema normalization, validation
or general reflection is added. Legacy items array is not an object or
Boolean schema and refuses this typed accessor; raw keyword access and
round-trip remain available.

All three consumers migrate without changing their declared schema
constraints or service behavior; required typed retrieval still refuses
the missing property. Search item-array refinement also uses Schema.items.
The API does not promise zero-copy edits or new performance numbers;
it avoids cloning entire sibling maps before selecting a subtree.

Pinned official reference:
- [properties.json](https://github.com/json-schema-org/JSON-Schema-Test-Suite/blob/8f7e745/validation/tests/properties.json)
  blob 164069b77544c3c523926ca6ee5e953cadac89f5, four "properties with
  boolean schema" vectors.
- [items.json](https://github.com/json-schema-org/JSON-Schema-Test-Suite/blob/8f7e745/validation/tests/items.json)
  blob d205740fa63599811aaa719952eaf11696b55255, four modern "items with
  boolean schema" vectors. Existing license at fixtures/reference/jsonschema-test-suite.LICENSE.

These already-known reference outcomes are exercised after typed
read/recomposition, not claimed to expand evaluator coverage. Additional
independent golden verifies exact sibling order and number lexeme
fidelity after editing selected child; definition lookup is literal,
including false and absent nodes; reference remains intact. Negative
malformed-map/type/legacy items controls. Verified actual scoped compiler below.

Actual pinned verification: exact archived base 6f11a669
plus proposed six paths; scope reduced to 14 relevant packages
(dependency closure of JSON Schema and the migrated consumers)
rather than rebuilding unrelated provider packages. Blood 0.0.30
(#b47e811c), BLOOD_JOBS=1, verdict cache disabled: check passed,
lint zero findings, native 284/284 across wood.jsonschema,
wood.service.search, wood.examples.search_schema_contract,
wood.examples.service_window and common.woctl. This includes
existing golden service-window schemas, retry configuration bounds,
search typed/dynamic parity and the three new access tests. Python
jsonschema 4.26.0 independently confirmed 8/8 official Boolean
outcomes. No new WASM build or benchmark for this scoped verification.
