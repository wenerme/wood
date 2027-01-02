#!/usr/bin/env python3
"""Pinned Draft2020-12 local unevaluatedProperties fixtures; no external retrieval."""
from decimal import Decimal
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator
from referencing import Registry
from referencing.exceptions import NoSuchResource

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")
retrievals = []
def deny_retrieval(uri):
    retrievals.append(uri)
    raise NoSuchResource(ref=uri)
root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/unevaluated_properties_tests.blood").read_text()
count = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("property_case("):
        continue
    match = re.fullmatch(r'property_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, line
    schema_text, value_text, expected = match.groups()
    schema = json.loads(schema_text, parse_float=Decimal)
    sample = json.loads(value_text, parse_float=Decimal)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema, registry=Registry(retrieve=deny_retrieval)).is_valid(sample)
    assert actual == (expected == "true"), (line, actual)
    count += 1
assert count==56 and not retrievals
print(f"jsonschema {PINNED}: {count} local unevaluatedProperties goldens agree (37 official, 19 Wood), zero external retrieval")
