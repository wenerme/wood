#!/usr/bin/env python3
"""Paired old/new native timing of the exact-corpus capture profile executables."""
import argparse, hashlib, json, os, statistics, subprocess
from datetime import datetime, timezone
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--old",required=True,type=Path)
p.add_argument("--new",required=True,type=Path)
p.add_argument("--output",required=True,type=Path)
a=p.parse_args()
bins={"old":a.old.resolve(),"new":a.new.resolve()}
env=os.environ.copy();env.pop("LD_PRELOAD",None)
data={"binary_sha256":{k:hashlib.sha256(v.read_bytes()).hexdigest() for k,v in bins.items()},
      "rounds":8192,"warmup":2,"samples":7,"timing":"in-process native monotonic clock; paired alternating order; no allocator shim",
      "measured_at_utc":datetime.now(timezone.utc).isoformat(),"results":{}}
modes=[(0,"recognition"),(1,"capture_presence"),(2,"capture_checksum")]
for i in range(9):
    for group,count in ((0,132),(1,41)) if i%2==0 else ((1,41),(0,132)):
        for mode,label in modes if i%2==0 else reversed(modes):
            pair={}
            for variant in ("old","new") if i%2==0 else ("new","old"):
                r=subprocess.run([bins[variant]],input=f"{mode}{group}2".encode(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,env=env,check=True)
                sample=json.loads(r.stdout);assert sample["rounds"]==8192
                pair[variant]=sample
            assert pair["old"]["sum"]==pair["new"]["sum"]
            if i>=2:data["results"].setdefault(f"{group}/{label}",[]).append(pair)
for key,pairs in data["results"].items():
    count=132 if key.startswith("0/") else 41
    old=[p["old"]["ns"]/(8192*count) for p in pairs];new=[p["new"]["ns"]/(8192*count) for p in pairs]
    ratios=[b/a for a,b in zip(old,new)]
    print(key,"old p50",round(statistics.median(old),1),"new p50",round(statistics.median(new),1),"paired ratio p50",round(statistics.median(ratios),3),"range",round(min(ratios),3),round(max(ratios),3))
a.output.write_text(json.dumps(data,indent=2,sort_keys=True)+"\n")
