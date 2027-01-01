#!/usr/bin/env python3
"""Pinned exact-number reference check of literal cardinality/uniqueItems cases."""
from decimal import Decimal
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator, validators

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")

def exact_integer(checker, value):
    return Draft202012Validator.TYPE_CHECKER.is_type(value, "integer") or (
        isinstance(value, Decimal) and value.is_finite() and value == value.to_integral_value()
    )

reference = validators.extend(
    Draft202012Validator,
    type_checker=Draft202012Validator.TYPE_CHECKER.redefine("integer", exact_integer),
)
root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/cardinality_tests.blood").read_text()
lines = [line.strip() for line in source.splitlines() if line.strip().startswith('cardinality_case(')]
assert lines, "goldens missing"
for line in lines:
    match = re.fullmatch(r'cardinality_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, f"not a literal golden: {line}"
    schema_text, value, expected = match.groups()
    # Exact decimal and integer input; no JS Number or f64 normalization.
    schema = json.loads(schema_text, parse_float=Decimal)
    value = json.loads(value, parse_float=Decimal)
    # check_schema selects its own meta-schema validator (not our extended
    # type-checker). Convert *only mathematically integral* decimal bounds
    # to exact Python int for that separate meta-schema admission; the actual
    # reference assertion below still uses original Decimal values.
    def meta_number(text):
        n = Decimal(text)
        return int(n) if n == n.to_integral_value() else n
    Draft202012Validator.check_schema(json.loads(schema_text, parse_float=meta_number))
    actual = reference(schema).is_valid(value)
    assert actual == (expected == "true"), (line, actual)
print(f"jsonschema {PINNED}: {len(lines)} exact cardinality/uniqueItems goldens agree")
