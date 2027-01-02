#!/usr/bin/env python3
"""Independent 2020-12 validation and meta-schema checks, format assertions disabled."""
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
source = (root / "pkg/jsonschema/annotation_tests.blood").read_text()
validations = 0
admissions = 0
for line in source.splitlines():
    line = line.strip()
    if line.startswith("annotation_case("):
        match = re.fullmatch(r'annotation_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
        assert match, f"not a literal golden: {line}"
        schema_text, value_text, expected = match.groups()
        schema = json.loads(schema_text)
        Draft202012Validator.check_schema(schema)
        actual = Draft202012Validator(schema, format_checker=None).is_valid(json.loads(value_text))
        assert actual == (expected == "true"), (line, actual)
        validations += 1
    elif line.startswith("invalid_annotation("):
        match = re.fullmatch(r'invalid_annotation\(r#"(.+)"#,"([^"]+)"\)\?', line)
        assert match, f"not a literal golden: {line}"
        schema_text, _wood_diagnostic = match.groups()
        try:
            Draft202012Validator.check_schema(json.loads(schema_text))
        except SchemaError:
            admissions += 1
        else:
            raise AssertionError(f"malformed annotation admitted: {line}")
assert validations and admissions
print(f"jsonschema {PINNED}: {validations} annotation validity and {admissions} malformed meta-schema controls agree")
