#!/usr/bin/env python3
"""Pinned independent oracle for the admitted static dynamic-reference cases."""
from importlib.metadata import version
from pathlib import Path
import json
import re
from jsonschema import Draft202012Validator

assert version("jsonschema") == "4.26.0"
root = Path(__file__).resolve().parents[1] / "pkg/jsonschema"
source = (root / "dynamic_fallback_tests.blood").read_text() + "\n" + (root / "dynamic_scope_tests.blood").read_text()
cases = 0
reference_divergences = 0
for line in source.splitlines():
    match = re.fullmatch(r'    dynamic_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?', line)
    if not match:
        continue
    schema, data, expected = match.groups()
    schema, data = json.loads(schema), json.loads(data)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(data)
    expected = expected == "true"
    # The pinned Python referencing library dynamically resolves an ordinary
    # $ref to a DynamicAnchor; this contradicts the pinned official static
    # reference case. Verify the exact known divergence, then independently
    # evaluate the equivalent static-anchor-only contract.
    if schema.get("$id") == "https://test.json-schema.org/ref-to-dynamic-anchor-is-static/root":
        assert actual != expected, (line, actual)
        for definition in schema["$defs"].values():
            definition["$anchor"] = definition.pop("$dynamicAnchor")
        actual = Draft202012Validator(schema).is_valid(data)
        reference_divergences += 1
    assert actual == expected, (line, actual)
    cases += 1
assert cases == 48
assert reference_divergences == 2
print(f"jsonschema 4.26.0: {cases-reference_divergences} direct goldens agree; {reference_divergences} pinned static $ref divergences confirmed via equivalent static-anchor schema ({cases} total: 35 official, 13 Wood)")
