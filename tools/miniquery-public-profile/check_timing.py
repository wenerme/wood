#!/usr/bin/env python3
"""Validate raw public phase passes and recompute per-input timing medians."""
import argparse
import hashlib
import json
import statistics
from pathlib import Path

GROUPS = [
    ("main_base_accept", 242), ("main_base_reject", 41),
    ("main_goldens", 48), ("main_realistic", 6),
    ("main_long_accepted", 6), ("main_late_rejected", 6),
    ("main_utf8_accepted", 240), ("main_non_utf8_accepted", 2),
]
MODES = ["recognize", "capture_presence", "typed_presence", "capture_checksum",
         "typed_checksum", "typed_utf8_checksum"]
PREFLIGHT = dict(preflight=True, lower_supported=89, lower_unsupported=6,
                 formatter_exact=252, formatter_nonfinite=1,
                 formatter_verification_limit=0)
def specs(reverse):
    for group in (range(7, -1, -1) if reverse else range(8)):
        modes = [4, 5] if group == 6 else list(range(5))
        for mode in (modes[::-1] if reverse else modes):
            name, cases = GROUPS[group]
            yield ("parse", group, mode, cases, f"{name}/{MODES[mode]}")
    for group in ([1, 0] if reverse else [0, 1]):
        yield ("lower", group, 0, [89, 6][group],
               ["lower/supported", "lower/unsupported"][group])
    for group in ([1, 0] if reverse else [0, 1]):
        yield ("format", group, 0, [252, 1][group],
               ["format/exact", "format/nonfinite"][group])

def validate(path, reverse):
    raw = path.read_bytes()
    docs = [json.loads(x) for x in raw.splitlines()]
    assert docs[0] == PREFLIGHT
    expected = list(specs(reverse))
    assert len(expected) == 41 and len(docs) == 1 + 7 * len(expected)
    cells = {}
    for i, (kind, group, mode, count, name) in enumerate(expected):
        rows = docs[1 + 7*i:1 + 7*(i+1)]
        rounds = rows[0]["rounds"]
        assert type(rounds) is int and 1 <= rounds <= 65536 and rounds & (rounds-1) == 0
        values = []
        for n, row in enumerate(rows):
            ns = row["elapsed_ns"]
            assert type(ns) is int and ns > 0
            assert row == dict(kind=kind, group=group, mode=mode, cases=count,
                               rounds=rounds, elapsed_ns=ns, sample=n)
            values.append(ns / (rounds * count) / 1000)
        cells[name] = dict(cases=count, rounds=rounds, p50_us=statistics.median(values),
                           min_us=min(values), max_us=max(values),
                           calibration_cap=rounds == 65536)
    ratios = {}
    for group, _ in GROUPS:
        pairs = [(1, 2), (3, 4)] if group != "main_utf8_accepted" else [(4, 5)]
        for base, candidate in pairs:
            one = f"{group}/{MODES[base]}"
            two = f"{group}/{MODES[candidate]}"
            ratios[f"{two}_over_{MODES[base]}"] = cells[two]["p50_us"] / cells[one]["p50_us"]
    return dict(raw_sha256=hashlib.sha256(raw).hexdigest(), sample_count=len(docs)-1,
                cells=cells, ratios=ratios)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("forward", type=Path)
    parser.add_argument("reverse", type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    receipt = dict(forward=validate(args.forward, False), reverse=validate(args.reverse, True))
    data = json.dumps(receipt, indent=2, sort_keys=True) + "\n"
    if args.out is not None:
        args.out.write_text(data)
    else:
        print(data, end="")
if __name__ == "__main__":
    main()
