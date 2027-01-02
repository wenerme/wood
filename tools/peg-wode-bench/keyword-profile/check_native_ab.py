#!/usr/bin/env python3
"""Validate raw unmetered Native-only keyword A/B and compute same-pass ratios."""
import argparse
import hashlib
import json
from pathlib import Path
import statistics

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
ORDER=(("baseline","packed"),("packed","baseline"))
NAMES=("mixed","accepted_only","rejected_only","short_base","long_base",
       "upstream_goldens","realistic_main","long_accepted","late_rejected")
COUNTS=(283,242,41,94,189,48,6,6,6)

def verify_samples(path,cases):
    raw=path.read_bytes()
    rows=[json.loads(line) for line in raw.splitlines()]
    assert len(rows)==63
    cells={}
    for mode,(group,count) in enumerate(zip(NAMES,cases)):
        part=rows[mode*7:(mode+1)*7]
        rounds=part[0]["rounds"]
        assert type(rounds) is int and 1<=rounds<=65536 and rounds&(rounds-1)==0
        values=[]
        for n,row in enumerate(part):
            ns=row["elapsed_ns"]
            assert type(ns) is int and ns>0
            assert row==dict(mode=mode,rounds=rounds,elapsed_ns=ns,sample=n)
            values.append(ns/(rounds*count)/1000)
        cells[group]=dict(cases=count,rounds=rounds,p50_us=statistics.median(values),
                          min_us=min(values),max_us=max(values),calibration_cap=rounds==65536)
    return dict(raw_sha256=hashlib.sha256(raw).hexdigest(),samples=len(rows),cells=cells)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("manifest",type=Path);p.add_argument("preflight",type=Path)
    p.add_argument("raw_dir",type=Path);p.add_argument("--out",type=Path);a=p.parse_args()
    m=json.loads(a.manifest.read_text());ready=json.loads(a.preflight.read_text())
    assert tuple(m["groups"])==NAMES and tuple(m["cases"])==COUNTS
    assert ready["source_manifest_sha256"]==sha(a.manifest)
    assert tuple(ready["groups"])==NAMES and tuple(ready["cases"])==COUNTS
    assert ready["checksum_per_round"]==m["checksums"]
    assert ready["timed_samples"]==0 and ready["exact_capture_and_resource_preflight"]
    assert ready["native_release_both_rebuilt"]
    for v in ("baseline","packed"):
        assert all(ready["variants"][v][n]==0 for n in ("check","build","preflight"))
    passes=[]
    for i,order in enumerate(ORDER):
        label=("forward","reverse")[i]
        run={v:verify_samples(a.raw_dir/f"{label}-{v}.jsonl",m["cases"]) for v in order}
        ratios={g:run["baseline"]["cells"][g]["p50_us"]/run["packed"]["cells"][g]["p50_us"] for g in NAMES}
        passes.append(dict(order=list(order),results=run,baseline_over_packed=ratios))
    result=dict(scope="unmetered Main45 capture+checksum native A/B, no JS/WASM",
                source_manifest_sha256=sha(a.manifest),preflight_sha256=sha(a.preflight),
                raw_sample_count=252,same_order_ratio_count=18,passes=passes)
    data=json.dumps(result,indent=2,sort_keys=True)+"\n"
    if a.out:a.out.write_text(data)
    else:print(data,end="")
if __name__=="__main__":main()
