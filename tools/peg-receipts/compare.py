#!/usr/bin/env python3
"""Inspect/compare recorded PEG benchmark receipts without executing a parser."""
from __future__ import annotations

import argparse
from collections import defaultdict
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
import sys

SHA256 = re.compile(r"[0-9a-f]{64}\Z")
COMMIT = re.compile(r"[0-9a-f]{40}\Z")
GROUPS = ("mixed", "accepted_only", "rejected_only")
SCOPES = {
    "action-free exact capture; same structural checksum; rejected JS exceptions vs Blood None; no full Peggy parity": "kernel-capture",
    "exact normalized Wode rule-family capture; same structural checksum; rejected JS exceptions vs Blood None; reduced dependencies for logic/boundary; no full MiniQuery parity": "kernel-wode",
    "exact normalized Wode Search boolean/keyword subset capture; same structural checksum; rejected JS exceptions vs Blood None; ComparisonExpr reduced to KeywordExpr; no full MiniQuery parity": "kernel-wode",
    "exact normalized Wode Search full rule closure capture; same structural checksum incl IEEE f64 words; rejected JS exceptions vs Blood None; no parseSearch wrapper or wider MiniQuery dialect parity": "kernel-wode",
    "exact normalized Wode MiniQuery Value 14-rule closure capture; same structural checksum incl IEEE f64 words and bool tags; rejected JS exceptions vs Blood None; no full MiniQuery parity": "kernel-wode",
    "exact normalized Wode MiniQuery Main 45-rule closure capture; same structural checksum incl IEEE f64 words and missing CASE else; rejected JS exceptions vs Blood None; no full 53-rule grammar or production typed AST timing": "kernel-wode",
    "action-free same-result capture subset, exact recursive preflight; parse + value traversal checksum; negative cases still JS SyntaxError vs Blood None": "kernel-capture-legacy",
    "recognition-only action-free subset; Peggy returns values/throws SyntaxError; Blood native/WASM bounded bool recognition": "kernel-recognition-legacy",
    "one-query Blood capture + deterministic tagged JSON via explicit wasm ABI; allocation/copy/free and JS decode/checksum included": "host-fresh",
    "full one-query ABI incl raw UTF16 transfer, capture encoding, copied output, JSON decoding and checksum": "host-workspace",
}


class Invalid(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise Invalid(message)


def unique(pairs):
    out = {}
    for k, v in pairs:
        require(k not in out, f"duplicate JSON key: {k}")
        out[k] = v
    return out


def read(path):
    raw = Path(path).read_bytes()
    require(len(raw) <= 16 * 1024 * 1024, "receipt/corpus exceeds 16 MiB")
    return json.loads(raw, object_pairs_hook=unique, parse_constant=lambda v: (_ for _ in ()).throw(Invalid(f"invalid JSON number {v}"))), hashlib.sha256(raw).hexdigest()


def uint(v, label, *, positive=False):
    require(type(v) is int and v >= int(positive), f"{label}: invalid integer")
    return v


def equal(a, b, label):
    require(a == b, f"{label}: mismatch")


def close(a, b, label):
    require(type(a) in (int, float) and math.isfinite(a) and math.isclose(a, b, rel_tol=1e-12, abs_tol=1e-9), f"{label}: inconsistent summary")


def pins(obj):
    """Keep every recorded hash, including declared artifact identity."""
    result = {}
    for key, value in obj.items():
        if key.endswith("_sha256"):
            require(isinstance(value, str) and SHA256.fullmatch(value), f"invalid {key}")
            result[key] = value
    if "artifacts" in obj:
        result["artifacts"] = pins(obj["artifacts"])
    return result


def units(value):
    require(isinstance(value, list), "UTF16 units must be a list")
    for v in value:
        require(type(v) is int and 0 <= v <= 65535, "invalid UTF16 unit")
    return value


def checksum(v):
    kind = v["kind"]
    if kind == "text":
        equal(set(v), {"kind", "units"}, "text shape")
        u = units(v["units"])
        return 11 + len(u) + sum(u)
    if kind == "list":
        equal(set(v), {"kind", "items"}, "list shape")
        require(isinstance(v["items"], list), "capture list must be list")
        return 17 + len(v["items"]) + sum(checksum(item) for item in v["items"])
    if kind == "integer":
        equal(set(v), {"kind", "value"}, "integer shape")
        return 37 + uint(v["value"], "capture integer")
    require(kind in ("null", "undefined") and set(v) == {"kind"}, "invalid capture kind")
    return 23 if kind == "null" else 29


def corpus_groups(corpus, scope, receipt):
    equal(corpus.get("peggy", corpus.get("version")), "5.1.1", "Peggy corpus version")
    starts = corpus["allowedStarts"]
    require(isinstance(starts, list) and starts and all(isinstance(s, str) for s in starts) and len(set(starts)) == len(starts), "invalid start rule list")
    cases = corpus["cases"]
    require(isinstance(cases, list) and cases, "empty corpus")
    recognition = scope == "kernel-recognition-legacy"
    accepted_key = "ok" if recognition else "accepted"
    seen = set()
    for row in cases:
        u = units(row["units"])
        start = uint(row["start"], "start")
        # Wode corpus uses direct indices; other fixtures reserve 0 for default.
        if scope != "kernel-wode":
            require(start < 1 + len(starts), "invalid start index")
        else:
            require(start < len(starts), "invalid start index")
        key = (start, tuple(u))
        require(key not in seen, "duplicate input/start")
        seen.add(key)
        require(type(row[accepted_key]) is bool, "invalid accepted flag")
        if not recognition:
            equal("value" in row, row[accepted_key], "capture presence")
            if row[accepted_key]:
                checksum(row["value"])
    base_count = uint(corpus.get("baseCount", len(cases)), "baseCount", positive=True)
    require(base_count <= len(cases), "baseCount exceeds corpus")
    base, extended = cases[:base_count], cases[base_count:]
    partition = lambda xs, accept: [c for c in xs if c[accepted_key] is accept]
    groups = {GROUPS[0]: base, GROUPS[1]: partition(base, True)}
    if scope not in ("kernel-recognition-legacy", "kernel-capture-legacy"):
        groups[GROUPS[2]] = partition(base, False)
    if scope == "kernel-wode":
        threshold = 3 if receipt["suite"] == "wode-string" else 8
        groups["short_base"] = [c for c in base if len(c["units"]) <= threshold]
        groups["long_base"] = [c for c in base if len(c["units"]) > threshold]
        if extended and receipt["suite"] not in ("wode-search-grammar","wode-miniquery-main"):
            groups["extended_accepted"] = partition(extended, True)
            groups["extended_rejected"] = partition(extended, False)
        if receipt["suite"] in ("wode-search-full", "wode-search-grammar"):
            full = receipt["suite"] == "wode-search-grammar"
            require(len(extended) == (18 if full else 0), "unexpected extended Search corpus")
            goldens = corpus["upstreamGoldens"]
            if full:
                equal(receipt["benchmark_only_extension_count"], len(extended), "Search benchmark extension count")
                equal(receipt["full_goldens_sha256"], goldens["fullFixtureSha256"], "full Search golden digest")
                equal(receipt["comparison_goldens_sha256"], goldens["comparisonFixtureSha256"], "comparison Search golden digest")
            equal(receipt["upstream_goldens"], goldens, "Search upstream goldens")
            equal(receipt["upstream_goldens_sha256"], goldens["fixtureSha256"], "Search golden digest")
            indices = goldens["indices"]
            expected = 75 if full else 30
            equal(goldens["count"], expected, "Search golden count")
            require(len(indices) == len(set(indices)) == expected and all(type(i) is int and 0 <= i < len(base) for i in indices), "Search golden indices")
            main = [c for c in base if c["start"] == 0]
            require(all(c["accepted"] for c in main), "unexpected reduced Search Main rejection")
            require(all(base[i]["start"] == 0 and base[i]["accepted"] for i in indices), "invalid Search golden case")
            groups["main_only"] = main
            groups["upstream_goldens"] = [base[i] for i in sorted(indices)]
            if full:
                for category in ("realistic_main", "long_accepted", "late_rejected"):
                    group = [c for c in extended if c["benchmarkGroup"] == category]
                    require(len(group) == 6, f"{category} extension count")
                    require(all(c["accepted"] == (category != "late_rejected") for c in group), f"{category} acceptance")
                    require(all(c["start"] == 0 if category == "realistic_main" else c["start"] in (17,29) for c in group), f"{category} start rules")
                    groups[category] = group
        if receipt["suite"]=="wode-miniquery-main":
            equal(len(base),283,"MiniQuery Main corpus count")
            equal(len(groups["accepted_only"]),242,"MiniQuery Main accepted count")
            equal(starts,["Main"],"MiniQuery Main start rules")
            require(all(c["start"]==0 for c in cases),"MiniQuery Main default start")
            equal(len(extended),18,"MiniQuery Main extensions")
            equal(receipt["benchmark_only_extension_count"],18,"MiniQuery Main receipt extension count")
            equal(receipt["admitted_corpus_sha256"],corpus["admittedCorpusSha256"],"MiniQuery Main admitted corpus digest")
            equal(receipt["upstream_goldens"],corpus["upstreamGoldens"],"MiniQuery Main upstream goldens")
            goldens=corpus["upstreamGoldens"]
            indices=goldens["indices"]
            equal(goldens["count"],48,"MiniQuery Main golden count")
            require(len(indices)==len(set(indices))==48 and all(type(i) is int and 0<=i<len(base) for i in indices),"MiniQuery Main golden indices")
            require(all(base[i]["accepted"] for i in indices),"MiniQuery Main golden acceptance")
            equal(goldens["sourceCommit"],"52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d","MiniQuery Main source commit")
            groups["upstream_goldens"]=[base[i] for i in sorted(indices)]
            for category in ("realistic_main","long_accepted","late_rejected"):
                group=[c for c in extended if c["benchmarkGroup"]==category]
                equal(len(group),6,"MiniQuery Main "+category+" count")
                require(all(c["accepted"]==(category!="late_rejected") for c in group),"MiniQuery Main "+category+" acceptance")
                groups[category]=group
            equal(receipt["start_rule_counts"],[{"start":"Main","accepted":242,"rejected":41}],"MiniQuery Main start rule inventory")
        if receipt["suite"]=="wode-miniquery-value":
            equal(len(base),481,"MiniQuery Value corpus count")
            equal(len(groups["accepted_only"]),227,"MiniQuery Value accepted count")
            require(not extended,"MiniQuery Value benchmark must not add cases")
            equal(starts,["Value","ref","name"],"MiniQuery Value start rules")
            for i,name in enumerate(("value_start","ref_start","name_start")):
                groups[name]=[c for c in base if c["start"]==i]
            equal(receipt["start_rule_counts"],[{"start":starts[i],"accepted":len(partition(groups[name],True)),
                "rejected":len(partition(groups[name],False))} for i,name in enumerate(("value_start","ref_start","name_start"))],
                "MiniQuery Value start rule inventory")
    else:
        require(not extended, "extended cases outside Wode scope")
    require(all(groups.values()), "empty benchmark group")
    counts = {k: len(v) for k, v in groups.items()}
    sums = {k: sum(checksum(c["value"]) if c["accepted"] else 31 for c in rows) for k, rows in groups.items()} if not recognition else None
    return groups, counts, sums


def stats(samples, count, elapsed_key):
    require(len(samples) == 7, "expected seven measured samples per group/engine")
    rates = []
    for s in samples:
        n = uint(s["rounds"], "sample rounds", positive=True) * count
        equal(s.get("queries", n), n, "sample query count")
        rates.append(uint(s[elapsed_key], "sample elapsed", positive=True) / n)
    ordered = sorted(rates)
    return {"samples": len(rates), "min_ns": ordered[0], "p50_ns": statistics.median(ordered), "p95_ns": ordered[math.ceil(.95 * len(ordered)) - 1], "max_ns": ordered[-1], "ns_per_input_samples": rates}


def check_summary(actual, reported, *, style):
    fields = {"min_ns": "ns_per_input_min", "p50_ns": "ns_per_input_p50", "p95_ns": "ns_per_input_p95_nearest_rank", "max_ns": "ns_per_input_max"}
    if style == "query":
        fields = {k: v.replace("input", "query") for k, v in fields.items()}
    if style == "workspace":
        fields = dict(zip(fields, ("min", "p50", "p95", "max")))
    for k, v in fields.items():
        close(reported[v], actual[k], v)
    if style != "workspace":
        equal(reported["samples" if style == "kernel" else "n"], actual["samples"], "summary sample count")
    qps = {"kernel": "inputs_per_second_at_p50", "query": "queries_per_second_at_p50", "workspace": "qps"}[style]
    close(reported[qps], 1e9 / actual["p50_ns"], qps)


def runtime_version(runtime, engine):
    require(isinstance(runtime, dict), "missing runtime versions")
    if engine == "bun":
        require(isinstance(runtime.get("bun"), str) and runtime["bun"], "missing Bun version")
    else:
        require(not runtime.get("bun") and isinstance(runtime.get("node"), str) and runtime["node"], "missing Node version")
    return runtime


def kernel_rows(receipt, scope, counts, sums):
    names = list(counts)
    if "corpus_counts" in receipt:
        equal(receipt["corpus_counts"], list(counts.values()), "corpus counts")
        equal(receipt.get("group_names", names), names, "group names")
    else:
        equal(receipt["corpus_count"], counts["mixed"], "corpus count")
        equal(receipt["accepted_count"], counts["accepted_only"], "accepted count")
        equal(receipt["rejected_count"], counts["mixed"] - counts["accepted_only"], "rejected count")
    if sums is not None:
        equal(receipt["checksum_per_round"], list(sums.values()), "checksum per round")
    equal(receipt.get("samples_per_group", receipt.get("samples")), 7, "sample count")
    require(isinstance(receipt.get("blood"), str) and receipt["blood"].startswith("blood 0.0.30 "), "unsupported/compiler version missing")
    require(isinstance(receipt.get("compiler"), dict) and receipt["compiler"], "missing compiler metadata")
    require(isinstance(receipt.get("build_flags"), dict) and receipt["build_flags"], "missing flags")
    passes = receipt.get("passes", [receipt] + receipt.get("replicates", []))
    require(isinstance(passes, list) and passes, "missing measurement passes")
    rows, versions, exact = [], {}, True
    engine_inventory = None
    for i, run in enumerate(passes):
        engines = {"native": run["native"]}
        for engine in ("node", "bun"):
            if "js" in run.get(engine, {}):
                for mode in ("js", "wasm"):
                    label = engine + ("/peggy" if mode == "js" else "/wasm-kernel")
                    entry = run[engine][mode]
                    equal(entry["mode"], mode, "runtime mode")
                    version = runtime_version(entry["runtime"], engine)
                    if label in versions:
                        equal(version, versions[label], "runtime version within receipt")
                    versions[label] = version
                    engines[label] = entry
        equal(set(engines), {"native", "node/peggy", "node/wasm-kernel"} | ({"bun/peggy", "bun/wasm-kernel"} if "bun/peggy" in engines else set()), "engine set")
        if engine_inventory is not None:
            equal(set(engines), engine_inventory, "engine inventory across passes")
        engine_inventory = set(engines)
        for label, entry in engines.items():
            if sums is not None:
                require(entry.get("exact_capture_preflight", entry.get("exact_capture_and_resource_preflight")) is True, f"{label}: exact preflight missing")
                if label != "native":
                    equal(entry["checksum_per_round"], list(sums.values()), f"{label} checksum")
            else:
                exact = False
            all_samples = entry["samples"]
            require(isinstance(all_samples, list) and len(all_samples) == 7 * len(names), "sample coverage")
            for sample in all_samples:
                require(uint(sample["mode"], "sample mode") < len(names), "sample mode out of range")
                uint(sample["sample"], "sample index")
            for j, group in enumerate(names):
                selected = [s for s in all_samples if s["mode"] == j]
                equal(sorted(s["sample"] for s in selected), list(range(7)), "sample indices")
                value = stats(selected, counts[group], "elapsed_ns")
                summary = entry["summary"][group]
                equal(summary["cases_per_round"], counts[group], "summary count")
                equal({s["rounds"] for s in selected}, {summary["rounds"]}, "summary rounds")
                check_summary(value, summary, style="kernel")
                rows.append({"pass": i, "engine": label, "group": group, "order": run.get("order"), **value})
    if receipt.get("suite")=="wode-miniquery-main":
        equal(len(passes),2,"MiniQuery Main counterbalanced pass count")
        order=["native","node/js","node/wasm"]+(["bun/js","bun/wasm"] if receipt.get("bun_requested") else [])
        equal(passes[0]["order"],order,"MiniQuery Main forward order")
        equal(passes[1]["order"],list(reversed(order)),"MiniQuery Main reverse order")
    if receipt.get("suite") in ("wode-search-grammar","wode-miniquery-value","wode-miniquery-main"):
        ready=receipt["before_timing_preflight"]
        expected={"native","node/js","node/wasm"} | ({"bun/js","bun/wasm"} if receipt.get("bun_requested") else set())
        equal(set(ready),expected,"Wode exact pre-timing engine coverage")
        require(ready["native"]["exact_capture_and_resource_preflight"] is True and ready["native"]["timed_samples"]==0,"missing Wode native pre-timing proof")
        for name in expected-{"native"}:
            host,mode=name.split("/")
            row=ready[name]
            require(row["exact_capture_preflight"] is True and row["timed_samples"]==0,"missing Wode host pre-timing proof")
            label=host+("/peggy" if mode=="js" else "/wasm-kernel")
            equal(row["runtime"],versions[label][host],"Wode pre-timing runtime version")
    return rows, versions, exact


def host_bytes(groups, corpus):
    # This receipt format uses the explicit class ABI start-name map, not
    # the generic Wode direct indices. Reject other host corpus layouts.
    equal(corpus["allowedStarts"], ["start", "nested", "empty"], "host start names")
    names = ("", "nested", "empty", "start")
    return {k: (
        sum(2 * (len(c["units"]) + len(names[c["start"]])) for c in rows),
        sum(len(json.dumps({"kind": "accepted", "value": c["value"]} if c["accepted"] else {"kind": "rejected"},
                           separators=(",", ":"), ensure_ascii=True).encode()) for c in rows)
    ) for k, rows in groups.items()}


def check_host_bytes(samples, expected):
    for s in samples:
        equal(uint(s["inputBytes"], "inputBytes"), expected[0] * s["rounds"], "host input byte count")
        equal(uint(s["outputBytes"], "outputBytes"), expected[1] * s["rounds"], "host output byte count")


def host_rows(receipt, scope, counts, sums, bytes_per_round):
    engine = "bun" if receipt["runtime"].get("bun") else "node"
    version = runtime_version(receipt["runtime"], engine)
    rows = []
    if scope == "host-fresh":
        equal(receipt["counts"], list(counts.values()), "host counts")
        equal(receipt["checksum_per_round"], list(sums.values()), "host checksum")
        require(receipt.get("exact_preflight") is True, "host exact preflight missing")
        exact = True
        expected = 7 * len(counts)
        require(len(receipt["samples"]) == expected, "host sample coverage")
        for j, group in enumerate(counts):
            selected = [s for s in receipt["samples"] if s["group"] == j]
            value = stats(selected, counts[group], "elapsedNs")
            check_host_bytes(selected, bytes_per_round[group])
            summary = receipt["summary"][group]
            check_summary(value, summary, style="query")
            for measure, key in [("inputBytes", "mean_input_bytes_per_query"), ("outputBytes", "mean_output_bytes_per_query")]:
                close(summary[key], sum(uint(s[measure], measure) for s in selected) / sum(s["queries"] for s in selected), key)
            rows.append({"pass": 0, "engine": engine + "/wasm-host-fresh", "group": group, **value})
        after = receipt["afterTiming"]
        equal(after["liveAllocations"], 0, "live host allocations")
        equal(after["allocations"], after["frees"], "host allocation balance")
    else:
        names = ("mixed", "accepted", "rejected")
        renamed = dict(zip(names, counts.values()))
        equal(receipt["counts"], renamed, "workspace counts")
        equal(receipt["totals"], dict(zip(names, sums.values())), "workspace checksum")
        # The historical experiment's source ran an exact preflight, but the
        # receipt has no explicit pass marker. Do not infer an attestation.
        exact = receipt.get("exact_preflight") is True
        equal(set(receipt["order"]), {"fresh", "workspace"}, "workspace engine modes")
        equal(set(receipt["groupOrder"]), set(names), "workspace group order")
        require(len(receipt["samples"]) == 7 * len(names) * 2, "workspace sample coverage")
        for group, count in renamed.items():
            paired_rounds = {}
            for mode in ("fresh", "workspace"):
                selected = [s for s in receipt["samples"] if s["group"] == group and s["mode"] == mode]
                equal(sorted(s["pair"] for s in selected), list(range(7)), "workspace pair indices")
                value = stats(selected, count, "elapsedNs")
                check_host_bytes(selected, bytes_per_round[dict(zip(names, counts))[group]])
                rounds = {s["pair"]: s["rounds"] for s in selected}
                if paired_rounds:
                    equal(rounds, paired_rounds, "workspace paired sample rounds")
                paired_rounds = rounds
                check_summary(value, receipt["summary"][group][mode], style="workspace")
                rows.append({"pass": 0, "engine": engine + "/wasm-host-" + mode, "group": group, "order": receipt["order"], **value})
        for mode in ("fresh", "workspace"):
            after = receipt["statsAfter"][mode]
            equal(after["liveAllocations"], 0, f"{mode} live allocations")
            equal(after["allocations"], after["frees"], f"{mode} allocation balance")
            if mode == "workspace":
                equal(after["allocations"], 4, "workspace allocations")
                equal(after["state"], "closed", "workspace state")
    return rows, {engine: version}, exact


def inspect(receipt_path, corpus_path, grammar_path=None, bindings_path=None):
    receipt, receipt_hash = read(receipt_path)
    corpus, corpus_hash = read(corpus_path)
    require(receipt.get("scope") in SCOPES, "unsupported receipt scope")
    scope = SCOPES[receipt["scope"]]
    equal(receipt["corpus_sha256"], corpus_hash, "corpus hash")
    hashes = pins(receipt)
    required = {"corpus_sha256"}
    if scope.startswith("kernel"):
        required |= {"grammar_sha256", "generated_source_sha256", "host_script_sha256", "kernel_template_sha256", "native_template_sha256"}
        if scope == "kernel-capture-legacy":
            require({"native_benchmark_sha256", "wasm_benchmark_sha256"} <= hashes.get("artifacts", {}).keys(), "legacy artifact hashes missing")
        elif scope != "kernel-recognition-legacy":
            require({"native_sha256", "wasm_sha256"} <= hashes.get("artifacts", {}).keys(), "artifact hashes missing")
    elif scope == "host-fresh":
        required |= {"wasm_sha256", "guest_source_sha256", "host_source_sha256", "class_generated_source_sha256"}
    else:
        required |= {"wasm_sha256", "fresh_source_sha256", "workspace_source_sha256"}
    if scope == "kernel-wode":
        required |= {"bindings_sha256", "expected_source_sha256", "oracle_source_sha256"}
        if receipt.get("suite") in ("wode-miniquery-value","wode-miniquery-main"):
            required |= {"reference_init_sha256","hooks_sha256","oracle_test_source_sha256",
                         "generated_kernel_sha256","generated_native_sha256"}
            equal(receipt["generator_benchmark"],"not executed; exact previously admitted generated source hash","MiniQuery Value generator scope")
            equal(receipt["blood_generation_process_wall_ns"],[],"MiniQuery Value generator timings")
            equal(receipt["build_wall_ns"]["generator_release"],None,"MiniQuery Value generator compile timing")
        if receipt.get("suite")=="wode-miniquery-main":
            required |= {"admitted_corpus_sha256","admitted_oracle_source_sha256","main_normalizer_sha256"}
    require(required <= hashes.keys(), f"missing hashes: {sorted(required - hashes.keys())}")
    for supplied, field in [(grammar_path, "grammar_sha256"), (bindings_path, "bindings_sha256")]:
        if supplied is not None:
            equal(receipt.get(field), hashlib.sha256(Path(supplied).read_bytes()).hexdigest(), field)
    if "baseline_main_commit" in receipt:
        require(isinstance(receipt["baseline_main_commit"], str) and COMMIT.fullmatch(receipt["baseline_main_commit"]), "invalid baseline commit")
    groups, counts, sums = corpus_groups(corpus, scope, receipt)
    if scope == "kernel-wode":
        equal(receipt["group_length_ranges"], [[min(len(c["units"]) for c in g), max(len(c["units"]) for c in g)] for g in groups.values()], "group lengths")
    if scope.startswith("kernel"):
        rows, versions, exact = kernel_rows(receipt, scope, counts, sums)
    else:
        rows, versions, exact = host_rows(receipt, scope, counts, sums, host_bytes(groups, corpus))
    identity = {"scope": scope, "scope_text": receipt["scope"], "hashes": hashes, "groups": counts, "checksum_per_round": sums, "runtime_versions": versions}
    for field in ("suite", "baseline_main_commit", "blood", "compiler", "build_flags", "blood_jobs", "host", "origin", "calibration_target_ns", "calibration_consecutive_probes", "warmup_batches", "source_dirty", "upstream_goldens"):
        if field in receipt:
            identity[field] = receipt[field]
    return {"receipt_sha256": receipt_hash, "identity": identity, "exact_preflight_recorded": exact, "rows": rows,
            "limitations": ["Validates recorded metadata and raw sample arithmetic; does not rerun parity or establish authentic timing.", "Rejected JS exceptions and native None may differ; no universal speed ratio.", "Host and kernel measurements are distinct; p95 is batch nearest-rank, not request tail latency."]}


def compare(a, b):
    equal(a["identity"]["scope"], b["identity"]["scope"], "comparison scope")
    require(a["exact_preflight_recorded"] and b["exact_preflight_recorded"], "strict comparison requires explicitly recorded exact preflight")
    for key in sorted(set(a["identity"]) | set(b["identity"])):
        equal(a["identity"].get(key), b["identity"].get(key), f"comparison {key}")
    def keyed(result):
        return {(r["pass"], r["engine"], r["group"]): r for r in result["rows"]}
    left, right = keyed(a), keyed(b)
    equal(set(left), set(right), "comparison row inventory")
    return {"identity": a["identity"], "left_receipt_sha256": a["receipt_sha256"], "right_receipt_sha256": b["receipt_sha256"],
            "rows": [{"pass": k[0], "engine": k[1], "group": k[2], "left": left[k], "right": right[k]} for k in sorted(left)], "limitations": a["limitations"]}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("receipt", type=Path)
    parser.add_argument("--corpus", type=Path, required=True)
    parser.add_argument("--grammar", type=Path)
    parser.add_argument("--bindings", type=Path)
    parser.add_argument("--compare", type=Path, help="second receipt; strict matching scope, source hashes and versions")
    args = parser.parse_args(argv)
    try:
        result = inspect(args.receipt, args.corpus, args.grammar, args.bindings)
        if args.compare:
            result = compare(result, inspect(args.compare, args.corpus, args.grammar, args.bindings))
    except (OSError, KeyError, IndexError, TypeError, ValueError, RecursionError) as e:
        print(f"invalid or incomparable receipt: {e}", file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, sort_keys=True, allow_nan=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
