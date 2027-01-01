#!/usr/bin/env python3
"""Optional, isolated-process host benchmark. No compiler or browser launch."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import statistics
import subprocess

HERE = Path(__file__).resolve().parent
GROUPS = {"main_all": 512, "main_base": 506, "upstream_goldens": 75, "realistic_main": 6}
MODES = ("peggy", "wasm-fresh", "wasm-reused")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def validate(receipt, runtime, mode, measure, artifact):
    assert receipt["schema_version"] == 1
    assert receipt["scope"] == "typed Search Main host values, not parser kernel"
    assert receipt["mode"] == mode and receipt["measure"] is measure
    assert receipt["wasm_sha256"] == artifact
    assert receipt["exact_preflight"] == 512
    assert receipt["output_capacity_bytes"] == 65536
    assert isinstance(receipt["runtime"].get(runtime), str)
    if runtime == "node":
        assert "bun" not in receipt["runtime"], "Node mode cannot use Bun"
    else:
        assert receipt["runtime"]["bun"], "Bun mode requires Bun"
    counts = {g["name"]: g["count"] for g in receipt["groups"]}
    assert counts == GROUPS
    assert all(g["checksum_per_round"] > 0 for g in receipt["groups"])
    samples = receipt["samples"]
    if not measure:
        assert samples == []
        return {}
    assert len(samples) == len(GROUPS) * 7
    p50 = {}
    for group, count in GROUPS.items():
        rows = [s for s in samples if s["group"] == group]
        assert [s["sample"] for s in rows] == list(range(7))
        assert len({s["rounds"] for s in rows}) == 1
        assert all(0 < s["rounds"] <= 65536 and s["queries"] == count * s["rounds"] and s["elapsed_ns"] > 0 for s in rows)
        values = [s["elapsed_ns"] / s["queries"] / 1000 for s in rows]
        p50[group] = {"min_us": min(values), "p50_us": statistics.median(values), "max_us": max(values)}
    return p50


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--node", default="node")
    p.add_argument("--bun", default="bun")
    p.add_argument("--wasm", type=Path, required=True)
    p.add_argument("--wasm-sha256", required=True, help="expected SHA256 of independently built guest")
    p.add_argument("--out", type=Path, required=True, help="new JSON receipt path (will not overwrite)")
    phase = p.add_mutually_exclusive_group(required=True)
    phase.add_argument("--preflight-only", action="store_true")
    phase.add_argument("--measure", action="store_true")
    args = p.parse_args()
    if args.out.exists():
        p.error("receipt path exists; preserve old measurements")
    if digest(args.wasm) != args.wasm_sha256:
        p.error("guest SHA256 differs")
    env = dict(os.environ, SEARCH_QUERY_WASM=str(args.wasm.resolve()), SEARCH_QUERY_WASM_SHA256=args.wasm_sha256)
    forward = [(runtime, mode) for runtime in ("node", "bun") for mode in MODES]
    orders = [forward, list(reversed(forward))] if args.measure else [forward]
    receipts = []
    common = None
    versions = {}
    for order, schedule in enumerate(orders):
        for runtime, mode in schedule:
            executable = args.node if runtime == "node" else args.bun
            command = [executable, str(HERE / "bench.mjs"), mode, "--measure" if args.measure else "--preflight-only"]
            raw = subprocess.run(command, env=env, check=True, capture_output=True, text=True)
            receipt = json.loads(raw.stdout)
            p50 = validate(receipt, runtime, mode, args.measure, args.wasm_sha256)
            identical = {k: receipt[k] for k in ("source_sha256", "corpus_sha256", "grammar_sha256", "initializer_sha256", "wasm_sha256", "groups")}
            if common is None:
                common = identical
            assert identical == common, "scope, source, corpus, guest or checksum changed"
            version = receipt["runtime"][runtime]
            assert versions.setdefault(runtime, version) == version, "runtime changed during timing"
            receipts.append({"order": order, "runtime": runtime, "raw": receipt, "summary": p50})
            print(f"order={order} runtime={runtime} mode={mode} exact_preflight={receipt['exact_preflight']}", flush=True)
    # Exclusive creation avoids rewriting a previous baseline. Do not imply
    # that measured physical hardware was exclusively reserved.
    with args.out.open("x") as stream:
        json.dump({"schema_version": 1, "measure": args.measure, "runtime_versions": versions,
                   "orders": orders, "measurements": receipts, "runner_sha256": digest(Path(__file__))}, stream, indent=2)
        stream.write("\n")


if __name__ == "__main__":
    main()
