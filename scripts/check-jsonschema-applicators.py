#!/usr/bin/env python3
"""Optional dev-only independent check of literal Blood applicator goldens."""
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")
root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/applicator_tests.blood").read_text()
lines = [line.strip() for line in source.splitlines() if line.strip().startswith("golden_case(")]
assert lines, "goldens missing"
for line in lines:
    match = re.fullmatch(r'golden_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, f"not a literal golden: {line}"
    schema, instance, expected = match.groups()
    schema = json.loads(schema)
    instance = json.loads(instance)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(instance)
    assert actual == (expected == "true"), (line, actual)
print(f"jsonschema {PINNED}: {len(lines)} Draft 2020-12 applicator golden cases agree")
