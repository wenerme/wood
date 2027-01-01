#!/usr/bin/env python3
"""Optional pinned reference verifier; preserve exact JSON numeric tokens."""
from decimal import Decimal
from importlib.metadata import version
from pathlib import Path
import json
import re

from jsonschema import Draft202012Validator, validators

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")

# Python int is unbounded; Decimal retains decimal/exponent literals.
# Adapt the reference's native Python type check to that exact representation,
# rather than testing rounded float or JS Number values.
def exact_integer(checker, value):
    return Draft202012Validator.TYPE_CHECKER.is_type(value, "integer") or (
        isinstance(value, Decimal) and value.is_finite() and value == value.to_integral_value()
    )

reference = validators.extend(
    Draft202012Validator,
    type_checker=Draft202012Validator.TYPE_CHECKER.redefine("integer", exact_integer),
)
root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/reference_tests.blood").read_text()
lines = [line.strip() for line in source.splitlines() if line.strip().startswith("ref_case(")]
assert lines, "goldens missing"
for line in lines:
    match = re.fullmatch(r'ref_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, f"not a literal golden: {line}"
    schema, instance, expected = match.groups()
    schema = json.loads(schema, parse_float=Decimal)
    instance = json.loads(instance, parse_float=Decimal)
    reference.check_schema(schema)
    actual = reference(schema).is_valid(instance)
    assert actual == (expected == "true"), (line, actual)
print(f"jsonschema {PINNED}: {len(lines)} exact-number Draft 2020-12 reference goldens agree")
