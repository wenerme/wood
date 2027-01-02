# Independent property/member validation coverage

Base 9670c866e5a7a2a722271e1009afdd1e0668f386. The existing
Draft202012 validator already implements properties, required and
additionalProperties; previous native regressions covered some raw cases
and patternProperties combinations, not all official modern fixtures.

Pinned [JSON Schema Test Suite revision 8f7e745](https://github.com/json-schema-org/JSON-Schema-Test-Suite/tree/8f7e745/validation/tests)
retrieved 2027-01-02. License already tracked at
fixtures/reference/jsonschema-test-suite.LICENSE.

| File | Blob | Modern vectors | New | Already present |
| --- | --- | ---: | ---: | ---: |
| required.json | 99de42ebbb20bf318c4f1647bc86d7066114bcee | 19 | 19 | 0 |
| properties.json | 164069b77544c3c523926ca6ee5e953cadac89f5 | 30 | 30 | 0 |
| additionalProperties.json | 338c4eb5e1cfcd8384d383624c0330e9a0f29aa3 | 24 | 16 | 8 |

All groups without legacy compatibility constraints or marked 4/6/2019
are included; old Draft 3-only forms are deliberately omitted. Modern
goldens total 73; 65 new and 8 previously existing raw golden triples,
compared using sorted JSON keys for semantic deduplication. This
preserves semantic expectations, not upstream text order. All fixture
numbers here are small integers. No precision claim about Ajv.

Empty name, control-character and escaped member names, Unicode patterns,
prototype-like names treated as ordinary own members, type-specific
applicability, nullable fields and adjacent applicator/property
interactions are independently represented. Native evaluator result
must agree with upstream goldens, not simply Ajv.

Two real observed Ajv 8.21.0 divergences under strict:false and
ownProperties:true, fixed seed not required (literal goldens):
- required with an empty string name: schema requires that name,
  ordinary object with only foo is invalid per upstream and Python;
  Ajv accepts.
- properties with __proto__ as a field name requiring a number:
  object containing that own string field is invalid per upstream and
  Python; Ajv accepts.

These are recorded only as local oracle correctness discrepancies;
there is no inference regarding applications, security impact or
other configurations. No remote input or live service testing.
Python jsonschema 4.26.0 independently agrees 65/65. Ajv 8.21.0
agrees 63/65; script requires exactly both named known differences
and fails any unexpected divergence. This is supplemental to the
existing generated DTO property test reference, not a replacement.

After integrating the files, commands (optional dev dependencies
already pinned in Wood):

    python scripts/check-jsonschema-member-official.py
    node scripts/check-jsonschema-member-official.mjs
    blood test wood.jsonschema --engine native

Actual native verification: separate capability-free workspace with
unchanged wood.json and wood.jsonschema copied from base plus the
new tests. Pinned Blood 0.0.30 (#b47e811c), BLOOD_JOBS=1,
BLOOD_NO_VERDICT_CACHE=1: check passed, lint zero findings,
three targeted native tests passed, executing all 65 independent
assertions. Both observed Ajv divergences pass the official
expectation with Wood, no implementation change required. WASM
was not rebuilt for this test-only change; no new WASM claim.
