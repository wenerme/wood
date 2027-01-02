#!/usr/bin/env python3
"""Validate exact benchmark sample inventory and report per-workload medians."""
import json
from pathlib import Path
from statistics import median
import sys

raw = [json.loads(line) for line in Path(sys.argv[1]).read_text().splitlines()]
assert len(raw) == 60
groups = {}
for row in raw:
    name = row["workload"]
    if "mode" not in row:
        assert name not in groups
        groups[name] = {"header": row, "sequential": [], "batch": []}
    else:
        groups[name][row["mode"]].append(row)
assert set(groups) == {"search-request", "search-result-item", "service-window-input", "retry-config"}

def summarize(rows, expected):
    assert len(rows) == 7 and {r["sample"] for r in rows} == set(range(7))
    assert len({r["rounds"] for r in rows}) == 1
    for r in rows:
        assert r["elapsed_ns"] > 0
        assert r["checksum"] == (expected * r["rounds"]) % (2**64)
        assert r["heap_allocs"] > 0 and r["heap_bytes"] > 0
    normal = {
        "ns_per_edit_encode": "elapsed_ns",
        "blood_heap_allocs_per_edit_encode": "heap_allocs",
        "blood_heap_bytes_per_edit_encode": "heap_bytes",
        "blood_buffer_copies_per_edit_encode": "buffer_copies",
    }
    return {k: median(r[v] / r["rounds"] for r in rows) for k, v in normal.items()}

report = {}
for name, group in groups.items():
    expected = group["header"]["checksum_per_round"]
    assert group["sequential"][0]["rounds"] == group["batch"][0]["rounds"]
    seq = summarize(group["sequential"], expected)
    bat = summarize(group["batch"], expected)
    report[name] = {
        "output_bytes": group["header"]["output_bytes"],
        "changes": group["header"]["changes"],
        "rounds_per_sample": group["batch"][0]["rounds"],
        "sequential": seq, "batch": bat,
        "median_elapsed_ratio_seq_over_batch": seq["ns_per_edit_encode"] / bat["ns_per_edit_encode"],
        "blood_alloc_ratio_seq_over_batch": seq["blood_heap_allocs_per_edit_encode"] / bat["blood_heap_allocs_per_edit_encode"],
        "blood_bytes_ratio_seq_over_batch": seq["blood_heap_bytes_per_edit_encode"] / bat["blood_heap_bytes_per_edit_encode"],
    }
print(json.dumps(report, indent=2))
