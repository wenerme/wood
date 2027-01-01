#!/usr/bin/env python3
"""Independent standard-library JSON oracle for actual native Wood outputs.

Not a build dependency. Keeps object member order/duplicates and numeric
lexemes, stronger than ordinary parsed-JS semantic equality.
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "pkg" / "api" / "openai" / "fixtures"

def parse(raw):
    return json.loads(
        raw,
        object_pairs_hook=lambda fields: ("object", tuple(fields)),
        parse_int=lambda value: ("number", value),
        parse_float=lambda value: ("number", value),
        parse_constant=lambda token: (_ for _ in ()).throw(ValueError(token)),
    )

def main():
    executable = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / "target" / "woody").resolve()
    cases = json.loads((FIXTURES / "cases.json").read_text())
    passed = 0
    for row in cases:
        source = (FIXTURES / row["file"]).read_bytes()
        result = subprocess.run([str(executable), "protocol-roundtrip", row["kind"]], input=source,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=20)
        if row["accept"]:
            if result.returncode != 0:
                raise AssertionError(f"{row['file']} rejected: {result.stderr.decode(errors='replace')}")
            if parse(source) != parse(result.stdout):
                raise AssertionError(f"{row['file']}: wire roundtrip changed JSON values/member order/number lexemes")
            # Second same-protocol encode is idempotent.
            replay = subprocess.run([str(executable), "protocol-roundtrip", row["kind"]],
                                    input=result.stdout, stdout=subprocess.PIPE,
                                    stderr=subprocess.PIPE, timeout=20)
            if replay.returncode or replay.stdout != result.stdout:
                raise AssertionError(f"{row['file']}: second roundtrip not idempotent")
        elif result.returncode != 2 or result.stdout or not result.stderr:
            raise AssertionError(f"{row['file']}: expected typed CLI rejection (exit 2, stderr only)")
        print(f"PASS {row['file']}")
        passed += 1
    print(f"{passed}/{len(cases)} native/Python fixture contract checks passed")

if __name__ == "__main__":
    main()
