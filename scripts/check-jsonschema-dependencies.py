#!/usr/bin/env python3
"""Pinned exact-number reference check for literal dependentRequired/dependentSchemas cases."""
from decimal import Decimal
from importlib.metadata import version
from pathlib import Path
from fractions import Fraction
import json
import re

from jsonschema import Draft202012Validator, validators, ValidationError

PINNED = "4.26.0"
if version("jsonschema") != PINNED:
    raise SystemExit(f"Expected jsonschema=={PINNED}; no install is attempted")

def exact_integer(checker, value):
    return Draft202012Validator.TYPE_CHECKER.is_type(value, "integer") or (
        isinstance(value, Decimal) and value.is_finite() and value == value.to_integral_value()
    )

# The reference's Python numeric remainder implementation can mix int and
# Decimal or lose precision on very long decimal quotients. Preserve exact
# arithmetic for this separate assertion while leaving its array applicator
# and validation implementation unchanged.
def exact_multiple(_validator, divisor, instance, _schema):
    if not isinstance(instance, (int, Decimal)) or isinstance(instance, bool):
        return
    quotient = Fraction(instance) / Fraction(divisor)
    if quotient.denominator != 1:
        yield ValidationError("nonintegral quotient")

reference = validators.extend(
    Draft202012Validator,
    validators={"multipleOf":exact_multiple},
    type_checker=Draft202012Validator.TYPE_CHECKER.redefine("integer", exact_integer),
)
def meta_number(text):
    n = Decimal(text)
    return int(n) if n == n.to_integral_value() else n

root = Path(__file__).resolve().parents[1]
source = (root / "pkg/jsonschema/dependency_tests.blood").read_text()
lines = [line.strip() for line in source.splitlines() if line.strip().startswith('dependency_case(')]
assert lines, "goldens missing"
for line in lines:
    match = re.fullmatch(r'dependency_case\(r#"(.+)"#,r#"(.+)"#,(true|false)\)\?', line)
    assert match, f"not a literal golden: {line}"
    schema_text, value_text, expected = match.groups()
    schema = json.loads(schema_text, parse_float=Decimal)
    value = json.loads(value_text, parse_float=Decimal)
    Draft202012Validator.check_schema(json.loads(schema_text, parse_float=meta_number))
    actual = reference(schema).is_valid(value)
    assert actual == (expected == "true"), (line, actual)
print(f"jsonschema {PINNED}: {len(lines)} exact dependentRequired/dependentSchemas goldens agree")
