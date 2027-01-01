#!/usr/bin/env python3
"""Repeat capture timings on retained binaries in reversed host order."""
import argparse
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
spec=importlib.util.spec_from_file_location("peg_bench_helpers",ROOT/"tools/peg-bench/bench.py")
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--receipt",required=True,type=Path)
    p.add_argument("--work",required=True,type=Path,help="retained isolated build directory")
    p.add_argument("--node",default="node")
    p.add_argument("--bun",required=True)
    args=p.parse_args()
    x=json.loads(args.receipt.read_text())
    work=args.work.resolve()
    wasm=work/"target/capture-bench.wasm";native=work/"target/native-capture-bench"
    assert base.sha(wasm)==x["artifacts"]["wasm_benchmark_sha256"]
    assert base.sha(native)==x["artifacts"]["native_benchmark_sha256"]
    assert base.sha(HERE/"corpus.json")==x["corpus_sha256"]
    assert base.sha(ROOT/"tools/peg-capture/capture.peggy")==x["grammar_sha256"]
    assert base.sha(HERE/"host.cjs")==x["host_script_sha256"]
    env=os.environ.copy()
    result={"measured_at_utc":datetime.now(timezone.utc).isoformat(),"order":["bun/js","bun/wasm","node/js","node/wasm","native"]}
    for engine,exe in [("bun",args.bun),("node",args.node)]:
        result[engine]={}
        for mode in ["js","wasm"]:
            print(f"Repeating {engine}/{mode}…",flush=True)
            out,peak=base.measured_process([exe,HERE/"host.cjs",mode,HERE/"corpus.json",ROOT/"tools/peg-capture/capture.peggy",wasm],work,env)
            m=json.loads(out)
            assert m["exact_capture_preflight"] and m["checksum_per_round"]==x["checksum_per_round"]
            m["summary"]=base.summary(m["samples"],{0:132,1:41});m["peak_rss_kib_sampled"]=peak
            result[engine][mode]=m
    print("Repeating native…",flush=True)
    out,native_rss=base.measured_process([native],work,env)
    samples=[json.loads(line) for line in out.decode().splitlines()]
    result["native"]={"samples":samples,"summary":base.summary(samples,{0:132,1:41}),
                      "peak_rss_kib_sampled":native_rss,"exact_capture_preflight":True}
    x.setdefault("replicates",[]).append(result)
    args.receipt.write_text(json.dumps(x,indent=2,sort_keys=True)+"\n")
    print("Repeat recorded")


if __name__=="__main__":
    main()
