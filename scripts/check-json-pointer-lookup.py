#!/usr/bin/env python3
"""Independent plain RFC 6901 cases from the standard and Wood diagnostics."""
import json
from decimal import Decimal
from pathlib import Path
import platform
import re

class ObjectPairs(list):
    pass

class LookupFailure(Exception):
    pass

def resolve(document, pointer):
    if pointer == "":
        return document
    assert pointer.startswith("/")
    prefix = ""
    for token in pointer[1:].split("/"):
        # Replace ~1 before ~0 to avoid interpreting an escaped tilde.
        assert not re.search(r"~(?![01])", token)
        member = token.replace("~1", "/").replace("~0", "~")
        parent = prefix
        prefix += "/" + token
        if isinstance(document, ObjectPairs):
            selected = [v for k, v in document if k == member]
            if not selected:
                raise LookupFailure("missing", prefix)
            if len(selected) > 1:
                raise LookupFailure("duplicate", prefix)
            document = selected[0]
        elif isinstance(document, list):
            if not re.fullmatch(r"0|[1-9][0-9]*", member):
                raise LookupFailure("index", prefix)
            if int(member) >= len(document):
                raise LookupFailure("missing", prefix)
            document = document[int(member)]
        else:
            raise LookupFailure("container", parent)
    return document

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/json/pointer_lookup_tests.blood").read_text()
count = failed = 0
for line in source.splitlines():
    line = line.strip()
    if line.startswith("pointer_failure_case("):
        match = re.fullmatch(r'pointer_failure_case\(r#"(.+)"#,"([^"]*)","([^"]*)","([^"]*)"\)\?', line)
        assert match, line
        text, path, kind, expected_path = match.groups()
        try:
            resolve(json.loads(text, object_pairs_hook=ObjectPairs), path)
        except LookupFailure as error:
            assert error.args == (kind, expected_path), (line, error.args)
        else:
            raise AssertionError(line)
        failed += 1
        continue
    if not line.startswith("pointer_case("):
        continue
    match = re.fullmatch(r'pointer_case\(r#"(.+)"#,("(?:[^"\\]|\\.)*"),r#"(.+)"#\)\?', line)
    assert match, line
    text, literal_path, target = match.groups()
    path = json.loads(literal_path.replace(r"\u{0}", r"\u0000"))
    actual = resolve(json.loads(text, object_pairs_hook=ObjectPairs, parse_float=Decimal), path)
    expected = json.loads(target, object_pairs_hook=ObjectPairs, parse_float=Decimal)
    assert type(actual) is type(expected), (line, actual, expected)
    assert actual == expected, (line, actual, expected)
    count += 1
assert count==20 and failed==8
print(f"Python {platform.python_version()} independent RFC6901 reference: {count} successes and {failed} failure paths agree")
