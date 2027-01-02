#!/usr/bin/env python3
"""Independent exact rational divisibility, no binary float / Decimal context rounding."""
from decimal import Decimal
from fractions import Fraction
from pathlib import Path
import platform
import re

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/json/divisibility_tests.blood").read_text()
count = 0
for line in source.splitlines():
    line = line.strip()
    if not line.startswith("division_case("):
        continue
    match = re.fullmatch(r'division_case\("([^"]+)","([^"]+)",(true|false)\)\?', line)
    assert match, line
    a, b, expected = match.groups()
    quotient = Fraction(Decimal(a)) / Fraction(Decimal(b))
    actual = quotient.denominator == 1
    assert actual == (expected == "true"), (line, actual)
    count += 1
assert count==28
print(f"Python {platform.python_version()} Fraction(Decimal) reference: {count} exact divisibility cases agree")
