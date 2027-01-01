#!/usr/bin/env python3
"""Measure exact native profile executable, with and without glibc shim."""
import argparse, json, os, statistics, subprocess, hashlib
from pathlib import Path
from datetime import datetime, timezone
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--profile",required=True,type=Path)
p.add_argument("--shim",required=True,type=Path)
p.add_argument("--output",required=True,type=Path)
a=p.parse_args()
binary=a.profile.resolve();shim=a.shim.resolve()
data={"alloc_public_calls":{},"uninstrumented_native":{}}
for group,count in [(0,132),(1,41)]:
    for mode,label in [(0,"recognition"),(1,"capture_presence"),(2,"capture_checksum")]:
        key=f"{group}/{label}";samples=[]
        for flag in [0,1]:
            env=os.environ.copy();env["LD_PRELOAD"]=str(shim)
            r=subprocess.run([binary],input=f"{mode}{group}{flag}".encode(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env,check=True)
            line=next(x for x in r.stderr.decode().splitlines() if x.startswith("allocation_probe "))
            counts={k:int(v) for k,v in (pair.split("=") for pair in line.split()[1:])}
            samples.append({"result":json.loads(r.stdout),"public_allocator":counts})
        data["alloc_public_calls"][key]={"zero":samples[0],"1024_rounds":samples[1],
                                      "diff":{k:samples[1]["public_allocator"][k]-v for k,v in samples[0]["public_allocator"].items()}}
order=[(0,"recognition"),(1,"capture_presence"),(2,"capture_checksum")]
env=os.environ.copy();env.pop("LD_PRELOAD",None)
for i in range(9):
    for group,count in ((0,132),(1,41)) if i%2==0 else ((1,41),(0,132)):
        for mode,label in order if i%2==0 else reversed(order):
            r=subprocess.run([binary],input=f"{mode}{group}2".encode(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env,check=True)
            sample=json.loads(r.stdout)
            if i>=2:data["uninstrumented_native"].setdefault(f"{group}/{label}",[]).append(sample)
for key,val in data["uninstrumented_native"].items():
    count=132 if key.startswith("0/") else 41
    ns=[v["ns"]/(v["rounds"]*count) for v in val]
    print(key,"p50",round(statistics.median(ns),1),"min/max",round(min(ns),1),round(max(ns),1))
data["measured_at_utc"]=datetime.now(timezone.utc).isoformat()
data["profile_binary_sha256"]=hashlib.sha256(binary.read_bytes()).hexdigest()
data["allocation_scope"]="public glibc allocator symbols only; not internal allocator counters"
data["timing_scope"]="native 8192 rounds, 7 measured, 2 warmup, uninstrumented"
a.output.write_text(json.dumps(data,indent=2,sort_keys=True)+"\n")
