#!/usr/bin/env python3
"""Validate complete counterbalanced parse receipts; no timing."""
import argparse,json,statistics
from pathlib import Path
ENGINES={"native":list(range(5)),"node-js":[1,3],"bun-js":[1,3],"node-wasm":list(range(5)),"bun-wasm":list(range(5))}
COUNTS=[242,41,48,6,6,6,240,2]
def read(p,engine,reverse,expected):
    rows=[json.loads(line) for line in p.read_text().splitlines()]
    assert rows[0]["preflight"] is True
    if engine!="native":
        assert rows[0]["kind"]==("wasm" if engine.endswith("wasm") else "js")
        assert rows[0]["counts"]==COUNTS
    groups=list(range(8));modes=ENGINES[engine][:]
    if reverse:groups.reverse();modes.reverse()
    schedule=[(g,m,s) for g in groups for m in modes for s in range(7)]
    assert len(rows)==len(schedule)+1,(p,len(rows))
    cells={}
    for row,(g,m,s) in zip(rows[1:],schedule):
        assert (row["group"],row["mode"],row["sample"])==(g,m,s)
        assert row["cases"]==COUNTS[g] and 1<=row["rounds"]<=65536 and row["rounds"]&(row["rounds"]-1)==0
        assert row["elapsed_ns"]>0
        key=(g,"presence" if m<3 else "checksum")
        value=row["checksum_per_round"]
        assert value>=0 and expected.setdefault(key,value)==value,(p,key,value)
        cells.setdefault((g,m),[]).append(row["elapsed_ns"]/row["rounds"]/row["cases"]/1000)
    return {f"{g}:{m}":statistics.median(samples) for (g,m),samples in cells.items()}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--receipts",type=Path,required=True);a=p.parse_args()
    expected={};medians={}
    for order in ["forward","reverse"]:
        medians[order]={e:read(a.receipts/f"{e}-{order}.jsonl",e,order=="reverse",expected) for e in ENGINES}
    ratios={}
    for order,engines in medians.items():
        entries={}
        for js in ["node-js","bun-js"]:
            for native in ["native","node-wasm","bun-wasm"]:
                entries[f"{js}/{native}"]={
                    f"{g}:{m}":engines[js][f"{g}:{1 if m<3 else 3}"]/engines[native][f"{g}:{m}"]
                    for g in range(8) for m in range(5)
                }
        ratios[order]=entries
    print(json.dumps({"unit":"microseconds/input","medians":medians,"js_cost_divided_by_blood_cost":ratios,
      "interpretation":"JS presence includes semantic actions and AST construction; checksum includes normalization. Native/WASM mode0 executes scoped actions; no strictly action-free recognition equivalence. Rejection uses exceptions vs typed result. Retain both orders."},indent=2,sort_keys=True))
if __name__=="__main__":main()
