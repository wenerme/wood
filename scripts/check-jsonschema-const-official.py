#!/usr/bin/env python3
"""Independent pinned Draft 2020-12 const golden check, exact decimal input."""
from importlib.metadata import version
from pathlib import Path
from decimal import Decimal
import json
import re

from jsonschema import Draft202012Validator

assert version("jsonschema") == "4.26.0"
source = (Path(__file__).resolve().parents[1] / "pkg/jsonschema/const_official_tests.blood").read_text()
cases = re.findall(r'^    const_official_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?$', source, re.M)
assert len(cases) == 55
for schema_text, input_text, expectation in cases:
    schema = json.loads(schema_text, parse_float=Decimal)
    instance = json.loads(input_text, parse_float=Decimal)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(instance)
    assert actual == (expectation == "true"), (schema, instance, expectation, actual)
print("jsonschema 4.26.0: all 55 pinned official const vectors agree")
