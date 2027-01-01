#!/usr/bin/env python3
"""Independent exact-rational verification of literal Blood multipleOf cases."""
from fractions import Fraction
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/multiple_tests.blood").read_text()
# No float/JavaScript numeric conversion. Fraction constructs directly from
# the original decimal token; integer quotient iff its denominator is one.
pattern = r'multiple_case\("([^"]+)","([^"]+)",(true|false)\)\?'
cases = re.findall(pattern, source)
assert cases, "missing literal cases"
for divisor, value, expected in cases:
    actual = (Fraction(value) / Fraction(divisor)).denominator == 1
    assert actual == (expected == "true"), (divisor, value, expected, actual)
print(f"Fraction exact rational oracle: {len(cases)} multipleOf cases agree")
