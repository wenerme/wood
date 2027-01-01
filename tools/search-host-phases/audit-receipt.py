#!/usr/bin/env python3
"""Account for already observed query/input/output counts, no runtime or timing."""
import argparse
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
CORPUS_SHA = "aea817a131e2f0238ad82abd78f9b1002123f6e2867410bf310e7f8c023130a2"
RECEIPT_SHA = "c8cffb8e48451937feaa35ad7c77f24c75331416586a6467be0819513c79978c"
WASM_SHA = "2a73d1e48ca09a889647a541b791dfe66bd48d027ec84fdb3ddfcbac229c4ce1"
LOOP_SHA = "8ea4647e6ad7b65b97f320a542aeb2226d728377970b42255cd149a5b94eb9e4"
GROUPS = ("main_all", "main_base", "upstream_goldens", "realistic_main")
FIELDS = {"queries": "count", "inputBytes": "input_utf16_bytes", "outputBytes": "output_json_bytes"}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path, pin=None):
    raw = path.read_bytes()
    if pin:
        require(digest(raw) == pin, f"unexpected pin: {path.name}")
    return json.loads(raw), digest(raw)


def expected_rows(corpus):
    require(corpus["baseCount"] == 1256 and len(corpus["cases"]) == 1274, "corpus scope")
    rows = []
    for index, c in enumerate(corpus["cases"]):
        if c["start"] != 0:
            continue
        require(c["accepted"], f"Main rejection at {index}")
        wire = json.dumps({"kind": "accepted", "value": c["value"]}, ensure_ascii=True, separators=(",", ":")).encode("ascii")
        rows.append({"index": index, "input_utf16_bytes": 2 * len(c["units"]),
                     "output_json_bytes": len(wire), "output_sha256": digest(wire)})
    groups = [rows, [c for c in rows if c["index"] < 1256],
              [c for c in rows if c["index"] in corpus["upstreamGoldens"]["indices"]],
              [c for c in rows if c["index"] >= 1256]]
    require([len(g) for g in groups] == [512, 506, 75, 6], "group counts")
    return rows, {name: {"count": len(group), **{key: sum(row[key] for row in group)
                    for key in ("input_utf16_bytes", "output_json_bytes")}}
                  for name, group in zip(GROUPS, groups)}


def calibration_rounds(rounds):
    # loop.mjs: 2 trials at 1,2,4,...,R including final when R<cap.
    # The cap iteration is not calibrated: while(rounds<65536).
    require(type(rounds) is int and 1 <= rounds <= 65536 and rounds & (rounds - 1) == 0,
            "round count must be valid power of two")
    return 2 * (2 * rounds - 1) if rounds < 65536 else 2 * (rounds - 1)


def audit(corpus, lengths, receipt):
    rows, groups = expected_rows(corpus)
    require(lengths["corpus_sha256"] == CORPUS_SHA and lengths["cases"] == rows, "per-case length/hash drift")
    for group, totals in groups.items():
        require(all(lengths["groups"][group][k] == v for k, v in totals.items()), f"group byte drift {group}")
    require(receipt["measure"] and len(receipt["measurements"]) == 12, "archive scope")
    result = []
    seen = set()
    for m in receipt["measurements"]:
        raw = m["raw"]
        mode = raw["mode"]
        if mode == "peggy":
            continue
        key = (m["order"], m["runtime"], mode)
        require(key not in seen and mode in ("wasm-fresh", "wasm-reused"), "duplicate or unexpected mode")
        seen.add(key)
        require(raw["exact_preflight"] == 512 and raw["corpus_sha256"] == CORPUS_SHA
                and raw["wasm_sha256"] == WASM_SHA and raw["source_sha256"]["loop.mjs"] == LOOP_SHA,
                "raw preflight or fixture/loop drift")
        require(raw["sample_policy"] == {"minimum_calibration_ns": 100000000, "warmups": 2,
                    "samples": 7, "clock": "performance.now", "max_rounds": 65536}, "sample policy drift")
        before = raw["stats_before"]
        actual = raw["stats_closed"]
        require(all(before[k] == 0 for k in FIELDS), "unexpected query counters at entry")
        total = {key: groups["main_all"][field] for key, field in FIELDS.items()}
        per_group = []
        for name, group in groups.items():
            samples = [s for s in raw["samples"] if s["group"] == name]
            require([s["sample"] for s in samples] == list(range(7)), f"sample rows {name}")
            rounds = samples[0]["rounds"]
            require(all(s["rounds"] == rounds and s["queries"] == rounds * group["count"]
                        for s in samples), f"sample scope {name}")
            cal = calibration_rounds(rounds)
            # Loop checks group checksum once, calibrates, then two warmups
            # and seven samples at final rounds. The exact all-group deep
            # equality traverse is the separate initial total above.
            group_rounds = 1 + cal + 9 * rounds
            for counter, field in FIELDS.items():
                total[counter] += group_rounds * group[field]
            per_group.append({"group": name, "sample_rounds": rounds,
                              "calibration_rounds": cal, "total_rounds_including_check_and_warmup": group_rounds})
        observed = {k: actual[k] for k in FIELDS}
        require(total == observed, f"query/input/output mismatch {key}")
        require(actual["liveAllocations"] == 0 and actual["allocations"] == actual["frees"], "lifecycle mismatch")
        require(actual["allocations"] == (4 * total["queries"] if mode == "wasm-fresh" else 4),
                "allocation count drift")
        result.append({"order": m["order"], "runtime": m["runtime"], "mode": mode,
                       "group_rounds": per_group, "reconstructed": total, "observed": observed,
                       "aggregate_output_input_ratio": observed["outputBytes"] / observed["inputBytes"]})
    require(len(result) == 8 and seen == {(o, rt, mode) for o in (0, 1) for rt in ("node", "bun")
                for mode in ("wasm-fresh", "wasm-reused")}, "expected both orders and all four WASM modes")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--receipt", type=Path, default=HERE.parent / "search-host-bench/search-host-linux-x86_64.json")
    args = parser.parse_args()
    corpus, _ = read(HERE.parent / "peg-wode-bench/search-grammar-corpus.json", CORPUS_SHA)
    lengths, length_sha = read(HERE / "lengths.json")
    receipt, receipt_sha = read(args.receipt, RECEIPT_SHA)
    result = audit(corpus, lengths, receipt)
    print(json.dumps({"schema_version": 1, "scope": "reconstructed previously observed transport counters, not stage timing",
                      "corpus_sha256": CORPUS_SHA, "length_receipt_sha256": length_sha,
                      "measurement_receipt_sha256": receipt_sha, "measured_loop_sha256": LOOP_SHA,
                      "matched_processes": len(result), "processes": result}, indent=2))


if __name__ == "__main__":
    main()
