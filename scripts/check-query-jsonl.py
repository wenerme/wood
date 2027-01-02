#!/usr/bin/env python3
"""Offline native CLI JSONL acceptance, including output before stdin EOF."""
import json
import os
from pathlib import Path
import selectors
import subprocess
import sys
import tempfile
import time

exe = str(Path(sys.argv[1]).resolve())
with tempfile.TemporaryDirectory() as work:
    query = Path(work) / "query.json"
    query.write_text('{"kind":"keep"}')
    args = [exe, "query", "doc", "filter", "--query", str(query), "--input", "-"]
    first = b' {"kind":"keep","n":9007199254740993} \r\n'
    final = '{"kind":"keep","text":"雪","n":1.00e+2}'.encode()
    with subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE) as proc:
        proc.stdin.write(first)
        proc.stdin.flush()
        observed = bytearray()
        with selectors.DefaultSelector() as selector:
            selector.register(proc.stdout, selectors.EVENT_READ)
            deadline = time.monotonic() + 10
            while len(observed) < len(first):
                events = selector.select(max(0, deadline - time.monotonic()))
                assert events, "matching record did not reach stdout before stdin EOF"
                chunk = os.read(proc.stdout.fileno(), len(first) - len(observed))
                assert chunk, "process closed stdout before matching record"
                observed.extend(chunk)
        assert observed == first
        assert proc.poll() is None
        proc.stdin.write(b'{"kind":"drop"}\n')
        # Split through the first non-ASCII UTF-8 code point.
        split = final.index("雪".encode()) + 1
        proc.stdin.write(final[:split])
        proc.stdin.flush()
        proc.stdin.write(final[split:])
        proc.stdin.close()
        assert proc.stdout.read() == final + b"\n"
        assert proc.stderr.read() == b""
        assert proc.wait(timeout=10) == 0
    invalid = subprocess.run(args, input=first + b'{"secret-fixture":\n', capture_output=True, timeout=10)
    assert invalid.returncode == 2 and invalid.stdout == first
    assert b"secret-fixture" not in invalid.stderr
    diag = json.loads(invalid.stderr)
    assert diag == {"format":"wood.query.jsonl.diagnostic/1","code":"invalid_record","line":2}, diag
    oversized = subprocess.run(args, input=b" " * 1048577, capture_output=True, timeout=10)
    assert oversized.returncode == 2 and oversized.stdout == b""
    assert json.loads(oversized.stderr)["code"] == "line_limit"
    assert json.loads(oversized.stderr)["line"] == 1
    query.write_text('{"$where":"not executed"}')
    with subprocess.Popen(args, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                          stderr=subprocess.PIPE) as proc:
        # Invalid query must fail before the caller supplies any stdin bytes.
        assert proc.wait(timeout=10) == 2
        assert proc.stdout.read() == b""
        assert json.loads(proc.stderr.read())["stage"] == "lower"
print("woody JSONL: pre-EOF output, exact UTF-8/number bytes, EOF, bounded errors and no query-time stdin passed")
