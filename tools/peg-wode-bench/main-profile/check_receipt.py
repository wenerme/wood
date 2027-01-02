#!/usr/bin/env python3
"""Verify ownership A/B raw samples/provenance and same-order ratios offline."""
from copy import deepcopy
import argparse
import hashlib
import json
import math
from pathlib import Path
import statistics

def require(ok,message):
    if not ok:
        raise ValueError(message)
def close(a,b,label):
    require(type(a) in (int,float) and math.isfinite(a) and math.isclose(a,b,rel_tol=1e-12,abs_tol=1e-9),label)
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def verify(receipt,manifest,preflight,manifest_hash,preflight_hash):
    require(receipt["manifest_sha256"]==preflight["manifest_sha256"]==manifest_hash,"manifest hash")
    require(receipt["preflight_sha256"]==preflight_hash and receipt["build_preflight"]==preflight,"preflight hash/content")
    require(preflight["timed_samples"]==0 and manifest["timed_samples"]==0,"unexpected preflight samples")
    bases,candidates=manifest["sources"]["baseline"],manifest["sources"]["candidate"]
    require(set(bases)==set(candidates),"source tree inventory")
    changed=[k for k in bases if bases[k]!=candidates[k]]
    require(changed==manifest["changed_source_paths"]==["examples/peg-wode-miniquery-main-generated/hooks.blood"],"more than one changed source")
    require(bases[changed[0]]=="76c5957046c4574054164e7c5aca10bad26633cf554771d135d8535d2e08f735","baseline hooks")
    require(candidates[changed[0]]=="3992453c9e0f775fb824b7f6350daea8e82d190cb6e0842b9df4ec570173a16c","candidate hooks")
    ref=manifest["reference"]
    require(receipt["groups"]==ref["group_names"] and receipt["counts"]==ref["corpus_counts"] and receipt["checksums"]==ref["checksum_per_round"],"corpus inventory")
    for variant,record in preflight["variants"].items():
        require(set(record["preflight"])=={"native","node/wasm","bun/wasm"},"variant preflight inventory")
        for engine,proof in record["preflight"].items():
            require(proof["timed_samples"]==0 and proof.get("exact_capture_preflight",proof.get("exact_capture_and_resource_preflight")) is True,"missing exact variant preflight")
    require(set(preflight["js_anchor"])=={"node","bun"} and all(p["exact_capture_preflight"] is True and p["timed_samples"]==0 for p in preflight["js_anchor"].values()),"JS anchor preflight")
    order=["baseline/native","candidate/native","node/js","baseline/node/wasm","candidate/node/wasm","bun/js","baseline/bun/wasm","candidate/bun/wasm"]
    require(len(receipt["passes"])==2 and receipt["passes"][0]["order"]==order and receipt["passes"][1]["order"]==list(reversed(order)),"counterbalanced pass inventory")
    totals=0;ratios=[]
    for i,run in enumerate(receipt["passes"]):
        require(set(run["engines"])==set(order),"engine set")
        for label,row in run["engines"].items():
            if label.endswith("/native"):
                require(row["exact_capture_and_resource_preflight"] is True,"native exact preflight")
            else:
                if label.endswith("/js"):
                    runtime=preflight["js_anchor"][label.split("/")[0]]["runtime"]
                else:
                    variant,host,mode=label.split("/")
                    runtime=preflight["variants"][variant]["preflight"][host+"/"+mode]["runtime"]
                require(row["runtime"]==runtime and row["exact_capture_preflight"] is True and row["checksum_per_round"]==receipt["checksums"],"host parity/runtime")
            samples=row["samples"];totals+=len(samples)
            require(len(samples)==7*len(receipt["groups"]),"sample coverage")
            for j,(group,count) in enumerate(zip(receipt["groups"],receipt["counts"])):
                selected=[s for s in samples if s["mode"]==j]
                require(sorted(s["sample"] for s in selected)==list(range(7)),"sample indices")
                require(len({s["rounds"] for s in selected})==1 and all(type(s["rounds"]) is int and s["rounds"]>0 and type(s["elapsed_ns"]) is int and s["elapsed_ns"]>0 for s in selected),"sample rounds or elapsed")
                values=sorted(s["elapsed_ns"]/(s["rounds"]*count) for s in selected)
                summary=row["summary"][group]
                require(summary["cases_per_round"]==count and summary["samples"]==7 and summary["rounds"]==selected[0]["rounds"],"summary metadata")
                for key,value in {"ns_per_input_p50":statistics.median(values),"ns_per_input_p95_nearest_rank":values[math.ceil(.95*len(values))-1],"ns_per_input_min":values[0],"ns_per_input_max":values[-1],"inputs_per_second_at_p50":1e9/statistics.median(values)}.items():
                    close(summary[key],value,"summary "+key)
        for engine in ("native","node/wasm","bun/wasm"):
            for group in receipt["groups"]:
                p=run["engines"]["baseline/"+engine]["summary"][group]["ns_per_input_p50"]
                q=run["engines"]["candidate/"+engine]["summary"][group]["ns_per_input_p50"]
                ratios.append((i,engine,group,p,q,p/q))
    require(totals==1008 and len(receipt["ratios"])==len(ratios)==54,"raw sample or ratio count")
    for row,(i,engine,group,p,q,r) in zip(receipt["ratios"],ratios):
        require((row["pass"],row["engine"],row["group"])==(i,engine,group),"ratio identity")
        close(row["baseline_p50_ns"],p,"ratio baseline");close(row["candidate_p50_ns"],q,"ratio candidate");close(row["baseline_over_candidate"],r,"ratio arithmetic")
    return {"samples":totals,"ratios":len(ratios),"passes":len(receipt["passes"]),"exact_preflight_recorded":True}
def main():
    d=Path(__file__).resolve().parent
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--receipt",type=Path,default=d/"ownership-ab-linux-x86_64.json")
    p.add_argument("--manifest",type=Path,default=d/"ownership-ab-manifest.json")
    p.add_argument("--preflight",type=Path,default=d/"ownership-ab-preflight.json")
    p.add_argument("--self-test",action="store_true")
    a=p.parse_args()
    raw,manifest,preflight=(json.loads(path.read_bytes()) for path in (a.receipt,a.manifest,a.preflight))
    mh,ph=sha(a.manifest),sha(a.preflight)
    result=verify(raw,manifest,preflight,mh,ph)
    if a.self_test:
        for mutate in [
            lambda r:r["passes"][1]["order"].reverse(),
            lambda r:r["passes"][0]["engines"]["baseline/native"]["samples"].pop(),
            lambda r:r["ratios"][0].update(baseline_over_candidate=0),
            lambda r:r["passes"][0]["engines"]["candidate/node/wasm"].update(exact_capture_preflight=False),
        ]:
            altered=deepcopy(raw);mutate(altered)
            try:verify(altered,manifest,preflight,mh,ph)
            except ValueError:pass
            else:raise ValueError("negative control accepted")
        result["negative_controls"]=4
    result["receipt_sha256"]=sha(a.receipt)
    result["limitations"]="Verifies recorded evidence and arithmetic; not physical timing authenticity or an independent parser run."
    print(json.dumps(result))
if __name__=="__main__":main()
