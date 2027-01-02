#!/usr/bin/env python3
"""Check shared structural cases against the pinned Draft 2020-12 meta-schema."""
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator
from jsonschema.exceptions import SchemaError

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/check_tests.blood").read_text()
accepted = rejected = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("schema_case("):
        continue
    match = re.fullmatch(r'schema_case\(r#"(.+)"#,(true|false),"([^"]*)"\)\?', line)
    assert match, line
    schema_text, expected, _wood_path = match.groups()
    try:
        Draft202012Validator.check_schema(json.loads(schema_text))
    except SchemaError:
        assert expected == "false", line
        rejected += 1
    else:
        assert expected == "true", line
        accepted += 1
assert accepted and rejected
print(f"jsonschema {PINNED}: {accepted} valid and {rejected} invalid schema shapes agree")
