# Independent official const equality coverage

Exact base 1516d22571c92f9f506763ff531b818048a49187.
[JSON Schema Test Suite const.json, revision 8f7e745](https://github.com/json-schema-org/JSON-Schema-Test-Suite/blob/8f7e745/validation/tests/const.json)
blob c74c1278e3de9fd50a4b912ac880b03ee65f1043; existing repository
fixtures/reference/jsonschema-test-suite.LICENSE applies. All 56 modern
vectors, one already present in reference_tests.blood (const 1 / 1.0);
55 new literal fixture triples. Preserve object-member order deliberately
to test reordering equality; preserve raw number lexemes including zeros
and float/integer spelling by parsing raw source numeric tokens as
strings for generation, not using JavaScript JSON.stringify. Escaped
Unicode spelling may be normalized without changing scalar values.

Important independently expected distinctions: boolean false/true !=
numeric zero/one, nesting these distinctions within lists and objects,
integer/decimal equality including negative zero, object-member order
irrelevance, array membership/order, exact distinction of adjacent
numbers at the IEEE-754 integer boundary, NUL embedded in string and
equality without Unicode normalization (Greek mu vs micro sign, composed
umlaut vs combining diaeresis).

Python jsonschema 4.26.0 using Decimal for floats: 55/55 agrees.
Ajv 8.21.0 strict:false, ownProperties:true: 55/55 agrees. This corpus
includes the exactly representable integer boundary 2^53 and adjacent
2^53-1 plus ordinary decimal values; no general arbitrary-precision
or lexical-preservation claim about Ajv. Separately, Wood retains
the official raw numeric spellings and its existing exact decimal
implementation handles larger range within documented limits.

Both scripts are optional development references using already pinned
dependencies. No changes to validator, user content, live providers or
unsupported regex/retrieval. Pinned native verification completed below.

    python scripts/check-jsonschema-const-official.py
    node scripts/check-jsonschema-const-official.mjs

Actual scoped pinned Blood 0.0.30 (#b47e811c): isolated unchanged
wood.json and wood.jsonschema from exact base plus the new test file.
BLOOD_JOBS=1, verdict cache disabled; check passed, lint zero
findings, one targeted native test passed (all 55 independent assertions).
No change to production evaluator necessary. WASM not rebuilt for
this test-only addition; no new WASM assertion.
