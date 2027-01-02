#!/usr/bin/env python3
"""Independent exact comparison using Python's Decimal (not binary float)."""
from decimal import Decimal
from pathlib import Path
import platform
import re

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/json/decimal_tests.blood").read_text()
count = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("decimal_case("):
        continue
    match = re.fullmatch(r'decimal_case\("([^"]+)","([^"]+)",(-?[0-9]+)i64\)\?', line)
    assert match, line
    a, b, expected = match.groups()
    left, right = Decimal(a), Decimal(b)
    actual = (left > right) - (left < right)
    assert actual == int(expected), (line, actual)
    count += 1
assert count==24
print(f"Python {platform.python_version()} Decimal reference: {count} exact numeric comparisons agree")
