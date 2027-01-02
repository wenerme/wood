#!/usr/bin/env python3
"""Independent 2020-12 parity of reusable structural validation fixtures."""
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
source = (root / "pkg/jsonschema/prepared_tests.blood").read_text()
count = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("prepared_case("):
        continue
    match = re.fullmatch(r'prepared_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, line
    schema_text, value_text, expected = match.groups()
    schema = json.loads(schema_text, parse_float=Decimal)
    value = json.loads(value_text, parse_float=Decimal)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema, registry=Registry(retrieve=deny_retrieval)).is_valid(value)
    assert actual == (expected == "true"), (line, actual)
    count += 1
assert count and not retrievals
print(f"jsonschema {PINNED}: {count} reusable-validation fixtures agree, zero external retrieval")
