#!/usr/bin/env python3
"""Verify literal authoring goldens against pinned Draft 2020-12 semantics."""
from decimal import Decimal
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/constraints_tests.blood").read_text()
count = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("constraint_case("):
        continue
    match = re.fullmatch(r'constraint_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, line
    schema_text, value_text, expected = match.groups()
    schema = json.loads(schema_text, parse_float=Decimal)
    value = json.loads(value_text, parse_float=Decimal)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(value)
    assert actual == (expected == "true"), (line, actual)
    count += 1
assert count
print(f"jsonschema {PINNED}: {count} typed authoring goldens agree")
