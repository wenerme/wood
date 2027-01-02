#!/usr/bin/env python3
"""Check the remaining 27 exact pinned local reference fixtures offline."""
from importlib.metadata import version
from pathlib import Path
import json
import re
from jsonschema import Draft202012Validator

assert version("jsonschema") == "4.26.0"
source = (Path(__file__).resolve().parents[1] / "pkg/jsonschema/reference_official_tests.blood").read_text()
count = 0
for line in source.splitlines():
    match = re.fullmatch(r'    reference_official_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?', line)
    if not match:
        continue
    schema, data, expected = match.groups()
    schema, data = json.loads(schema), json.loads(data)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(data)
    assert actual == (expected == "true"), (line, actual)
    count += 1
assert count == 27
print("jsonschema 4.26.0: 27 remaining pinned local ref.json goldens agree")
