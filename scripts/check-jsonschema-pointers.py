#!/usr/bin/env python3
"""Pinned exact local pointer reference test; external resource retrieval is forbidden."""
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
local = Registry(retrieve=deny_retrieval)
root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/pointer_tests.blood").read_text()
lines = [line.strip() for line in source.splitlines() if line.strip().startswith('pointer_case(')]
assert lines, "goldens missing"
for line in lines:
    match = re.fullmatch(r'pointer_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, f"not a literal golden: {line}"
    schema_text, value_text, expected = match.groups()
    schema = json.loads(schema_text, parse_float=Decimal)
    value = json.loads(value_text, parse_float=Decimal)
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema, registry=local).is_valid(value)
    assert actual == (expected == "true"), (line, actual)
assert not retrievals, retrievals
print(f"jsonschema {PINNED}: {len(lines)} local schema pointer goldens agree; zero external retrieval")
