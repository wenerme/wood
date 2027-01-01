#!/usr/bin/env python3
"""Verify literal content annotation goldens independently; never decode payload."""
from importlib.metadata import version
from pathlib import Path
from decimal import Decimal
import json
import re

from jsonschema import Draft202012Validator

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/content_tests.blood").read_text()
lines = [line.strip() for line in source.splitlines() if line.strip().startswith('content_case(')]
assert lines, "goldens missing"
for line in lines:
    match = re.fullmatch(r'content_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, f"not a literal golden: {line}"
    schema_text, value_text, expected = match.groups()
    schema = json.loads(schema_text, parse_float=Decimal)
    value = json.loads(value_text, parse_float=Decimal)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema).is_valid(value)
    assert actual == (expected == "true"), (line, actual)
print(f"jsonschema {PINNED}: {len(lines)} content annotation goldens agree")
