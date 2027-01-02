#!/usr/bin/env python3
"""Independent pinned Draft 2020-12 checks for the exact member golden cases."""
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator

assert version("jsonschema") == "4.26.0"
source = (Path(__file__).resolve().parents[1] / "pkg/jsonschema/member_official_tests.blood").read_text()
cases = re.findall(r'^    official_member_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$', source, re.M)
assert len(cases) == 65
for schema_text, input_text, expectation in cases:
    schema, instance = json.loads(schema_text), json.loads(input_text)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(instance)
    assert actual == (expectation == "true"), (schema, instance, expectation, actual)
print("jsonschema 4.26.0: all 65 pinned official member vectors agree")
