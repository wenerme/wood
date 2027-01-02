#!/usr/bin/env python3
"""Validate exact Main45 meter rows; never interpret counts as allocations."""
import argparse
import hashlib
import json
from pathlib import Path

NAMES=("mixed","accepted_only","rejected_only","short_base","long_base",
       "upstream_goldens","realistic_main","long_accepted","late_rejected")
COUNTS=(283,242,41,94,189,48,6,6,6)
FIELDS=("charge_calls","charged_steps","max_depth","recognizer_entries","capture_entries","hook_calls",
        "text_vectors","text_units","capture_vecs","capture_pushes","label_vecs","label_pushes",
        "chain_calls","chain_tail_items","chain_label_clone_nodes","chain_head_clone_nodes","chain_right_clone_nodes",
        "chain_prior_clone_calls","chain_prior_clone_slots","chain_prior_clone_nodes","chain_moved_children","chain_appends",
        "reserved_calls","reserved_valid_labels","reserved_units","reserved_len_eligible","reserved_non_ascii","reserved_hits")
PIN="6fa80e4a863950882d18c3ec2b8d2ff0d34cdef559a5e71e54d2d4b103aaed36"

def groups(path):
    raw=path.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==PIN
    data=json.loads(raw)
    base=data["cases"][:data["baseCount"]]
    extra=data["cases"][len(base):]
    expected=[base,[x for x in base if x["accepted"]],[x for x in base if not x["accepted"]],
              [x for x in base if len(x["units"])<=8],[x for x in base if len(x["units"])>8],
              [base[i] for i in sorted(data["upstreamGoldens"]["indices"])]]
    expected += [[x for x in extra if x["benchmarkGroup"]==name] for name in NAMES[6:]]
    assert tuple(map(len,expected))==COUNTS
    assert all(x["start"]==0 for x in base+extra)
    return expected

def verify(path,expected):
    raw=path.read_bytes()
    rows=[json.loads(x) for x in raw.splitlines()]
    assert len(rows)==2*sum(COUNTS)
    i=0
    totals={}
    for group,cases in enumerate(expected):
        for cap in (False,True):
            subset=[]
            for index,c in enumerate(cases):
                row=rows[i];i+=1
                assert set(row)==set(FIELDS)|{"group","index","capture","accepted"}
                assert (row["group"],row["index"],row["capture"],row["accepted"])==(group,index,cap,c["accepted"])
                assert all(type(row[x]) is int and row[x]>=0 for x in FIELDS)
                assert row["charge_calls"]<=row["charged_steps"]<=1000000 and row["max_depth"]<=256
                assert row["reserved_calls"]<=row["hook_calls"]
                assert row["reserved_valid_labels"]<=row["reserved_calls"]
                assert row["reserved_len_eligible"]<=row["reserved_valid_labels"]
                assert row["reserved_non_ascii"]==0 # pinned ASCII bare_name
                assert row["reserved_hits"]<=row["reserved_calls"]
                subset.append(row)
            name=NAMES[group]+("/capture" if cap else "/recognize")
            totals[name]={x:max(r[x] for r in subset) if x=="max_depth" else sum(r[x] for r in subset) for x in FIELDS}
            totals[name]["cases"]=len(subset)
    # Candidate and baseline both use ownership-first chain; all semantic
    # counters must be identical, including the charged-step path and
    # success/rejection. Group overlaps are deliberate, never summed globally.
    return rows,totals,hashlib.sha256(raw).hexdigest()

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("corpus",type=Path);p.add_argument("baseline",type=Path);p.add_argument("packed",type=Path)
    p.add_argument("--out",type=Path);a=p.parse_args()
    expected=groups(a.corpus)
    baseline,b,h=verify(a.baseline,expected)
    packed,q,j=verify(a.packed,expected)
    assert baseline==packed,"metered control-flow/counter mismatch"
    receipt={"scope":"semantic site counters, not allocator calls, copied byte counts or throughput",
             "rows_per_variant":len(baseline),"raw_sha256":{"baseline":h,"packed":j},
             "identical_semantic_counters":True,"group_totals":b}
    result=json.dumps(receipt,indent=2,sort_keys=True)+"\n"
    if a.out:a.out.write_text(result)
    else:print(result,end="")
if __name__=="__main__":main()
