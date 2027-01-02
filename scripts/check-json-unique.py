#!/usr/bin/env python3
"""Independent duplicate policy oracle using Python's pair-preserving JSON parser."""
import json
from pathlib import Path
import platform
import re
import sys

class ObjectPairs(list):
    pass

def pointer(path, key):
    return path + "/" + key.replace("~", "~0").replace("/", "~1")

def first_duplicate(value, path=""):
    if isinstance(value, ObjectPairs):
        seen = set()
        for key, item in value:
            member = pointer(path, key)
            if key in seen:
                return member
            seen.add(key)
            result = first_duplicate(item, member)
            if result is not None:
                return result
    elif isinstance(value, list):
        for i, item in enumerate(value):
            result = first_duplicate(item, pointer(path, str(i)))
            if result is not None:
                return result
    return None

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/json/dom_tests.blood").read_text()
cases = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("unique_case("):
        continue
    match = re.fullmatch(r'unique_case\(r#"(.+)"#,(true|false),"([^"]*)"\)\?', line)
    assert match, line
    text, expected, encoded_path = match.groups()
    value = json.loads(text, object_pairs_hook=ObjectPairs)
    # Blood string \u{0} denotes NUL; JSON Pointer path is decoded text.
    path = encoded_path.replace(r"\u{0}", "\0")
    duplicate = first_duplicate(value)
    assert (duplicate is None) == (expected == "true"), line
    if duplicate is not None:
        assert duplicate == path, (line, duplicate)
    cases += 1
assert cases
print(f"Python {platform.python_version()} pair-preserving JSON oracle: {cases} unique-path goldens agree")
