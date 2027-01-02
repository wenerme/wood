#!/usr/bin/env python3
"""Only the 12 pinned official supported pattern/propertyNames fixtures.
Python regex differs from ECMAScript for some controls; Node is the
authoritative recognition oracle for the complete sequence corpus.
"""
from importlib.metadata import version
from pathlib import Path
import json
import re
from jsonschema import Draft202012Validator
from referencing import Registry
from referencing.exceptions import NoSuchResource

assert version("jsonschema") == "4.26.0"
retrievals = []
def deny(uri):
    retrievals.append(uri)
    raise NoSuchResource(ref=uri)

source = (Path(__file__).resolve().parents[1] / "pkg/jsonschema/pattern_tests.blood").read_text()
count = 0
for line in source.splitlines():
    if not line.strip().startswith("pattern_case("):
        continue
    if count == 12:
        break
    m = re.fullmatch(r'pattern_case\(r#"(.*)"#,r#"(.*)"#,(true|false)\)\?', line.strip())
    assert m, line
    schema, value = map(json.loads, m.groups()[:2])
    Draft202012Validator.check_schema(schema)
    actual = Draft202012Validator(schema, registry=Registry(retrieve=deny)).is_valid(value)
    assert actual == (m[3] == "true"), line
    count += 1
assert count == 12 and not retrievals
print("jsonschema 4.26.0: 12 pinned official pattern/propertyNames goldens agree, zero external retrieval")
