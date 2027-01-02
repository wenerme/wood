#!/usr/bin/env python3
"""Project independently pinned existing MiniQuery reference fixtures; no execution/timing."""
import argparse
from collections import Counter
import hashlib,json,re
from pathlib import Path
PINS={
 "tools/peg-wode-bench/miniquery-main-corpus.json":"6fa80e4a863950882d18c3ec2b8d2ff0d34cdef559a5e71e54d2d4b103aaed36",
 "pkg/lang/miniquery/reference_tests.blood":"2a3ac6d03b8bb32733e6f7d6c94dfa13c441182ac9bc294e26256290efda3ed3",
 "pkg/lang/miniquery/ast_format_reference.blood":"e6b95a12702396a71accc23087d489fc6f530af2009e42fad81eb6d58f87adbc",
}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def units(s):
    b=s.encode("utf-16-le","surrogatepass")
    return [int.from_bytes(b[i:i+2],"little") for i in range(0,len(b),2)]
def from_units(s):return [int(x[:-3]) for x in s.split(",") if x]
def utf8_ok(u):
    try:bytes(x for n in u for x in (n&255,n>>8)).decode("utf-16-le")
    except UnicodeError:return False
    return True
def checksum(v):
    k=v["kind"]
    if k=="text":return 11+len(v["units"])+sum(v["units"])
    if k=="list":return 17+len(v["items"])+sum(checksum(x) for x in v["items"])
    if k=="integer":return 37+v["value"]
    return 23 if k=="null" else 29
def load(repo):
    for path,digest in PINS.items():
        assert sha(repo/path)==digest,f"reference fixture drift {path}"
    main=json.loads((repo/"tools/peg-wode-bench/miniquery-main-corpus.json").read_text())
    assert main["baseCount"]==283 and main["allowedStarts"]==["Main"]
    raw=[]
    for i,row in enumerate(main["cases"]):
        raw.append(dict(index=i,units=row["units"],accepted=row["accepted"],utf8=utf8_ok(row["units"]),
                        group=row.get("benchmarkGroup","base"),
                        expected=row.get("value"),checksum=checksum(row["value"]) if row["accepted"] else 31))
    assert len(raw)==301 and sum(r["accepted"] for r in raw)==254
    reference=(repo/"pkg/lang/miniquery/reference_tests.blood").read_text()
    row_text=reference.split("let rows=[",1)[1].split("\n    ]",1)[0]
    rows=[json.loads(line.strip().rstrip(",")) for line in row_text.splitlines() if line.strip()]
    assert len(rows)==38
    for row in rows:json.loads(row)
    case_text=reference.split("let cases=[",1)[1].split("\n    ]",1)[0]
    predicates=[json.loads("["+m.group(1)+"]") for m in re.finditer(r"^\s*\((.*)\),?\s*$",case_text,re.M)]
    assert len(predicates)==89 and all(len(x)==3 and len(x[2])==38 and set(x[2])<=set("TFUE") for x in predicates)
    for_list=re.findall(r"for query in (\[[^\n]+\]) \{",reference)
    assert len(for_list)==2
    invalid,unsupported=map(json.loads,for_list)
    assert len(invalid)==13 and len(unsupported)==6
    predicates=[{"source":x[0],"units":units(x[0]),"legacy_canonical":x[1],"outcomes":x[2]} for x in predicates]
    fmt_ref=(repo/"pkg/lang/miniquery/ast_format_reference.blood").read_text()
    fmt=[{"units":from_units(i),"expected":from_units(o),"status":s,"utf8":utf8_ok(from_units(i))}
         for i,o,s in re.findall(r"AstFormatSourceCase\{input:\[(.*?)\],expected:\[(.*?)\],status:\.(\w+)\}",fmt_ref)]
    assert len(fmt)==253 and Counter(c["status"] for c in fmt)=={"Exact":252,"NonFinite":1}
    # Distinct named cohorts, not merged sampled outcomes.
    lookup={tuple(r["units"]):r for r in raw}
    fmt_map={tuple(r["units"]):r for r in fmt}
    overlap=[r["source"] for r in predicates if tuple(r["units"]) in lookup and lookup[tuple(r["units"])]["accepted"]]
    inter=[r["source"] for r in predicates if tuple(r["units"]) in fmt_map]
    assert len(overlap)==len(inter)==8
    groups={
       "main_base_accept":[r["index"] for r in raw if r["group"]=="base" and r["accepted"]],
       "main_base_reject":[r["index"] for r in raw if r["group"]=="base" and not r["accepted"]],
       "main_goldens":sorted(main["upstreamGoldens"]["indices"]),
       "main_realistic":[r["index"] for r in raw if r["group"]=="realistic_main"],
       "main_long_accepted":[r["index"] for r in raw if r["group"]=="long_accepted"],
       "main_late_rejected":[r["index"] for r in raw if r["group"]=="late_rejected"],
       "main_utf8_accepted":[r["index"] for r in raw if r["group"]=="base" and r["accepted"] and r["utf8"]],
       "main_non_utf8_accepted":[r["index"] for r in raw if r["group"]=="base" and r["accepted"] and not r["utf8"]],
    }
    return {"fixture_sha256":PINS,"scope":"selected existing independent syntax, predicate and native formatting contracts; no measurements",
       "main":{"groups":groups,"cases":raw},
       "predicates":{"cases":predicates,"rows":rows,"syntax_rejected":invalid,"valid_but_lowering_unsupported":unsupported,
          "outcome_counts":dict(Counter("".join(x["outcomes"] for x in predicates)))},
       "formatter":{"source_cases":fmt,"status":"Wode expected spelling; actual Wood strict verification/resource result must be classified in compiler preflight"},
       "cross_cohort_overlap":{"predicate_main":overlap,"predicate_formatter":inter},
       "limits":"No timing, no Blood execution; runtime limits and strict formatter admission only by actual preflight."}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--repo",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--check",action="store_true");a=p.parse_args()
    m=load(a.repo);raw=json.dumps(m,ensure_ascii=True,separators=(",",":"))+"\n"
    if a.check:assert a.out.read_text()==raw
    else:a.out.write_text(raw)
    print(json.dumps({"main_groups":{k:len(v) for k,v in m["main"]["groups"].items()},"predicate_count":len(m["predicates"]["cases"]),
     "row_count":len(m["predicates"]["rows"]),"predicate_outcomes":m["predicates"]["outcome_counts"],"formatter_status":dict(Counter(x["status"] for x in m["formatter"]["source_cases"])),
     "formatter_utf8":sum(x["utf8"] for x in m["formatter"]["source_cases"]),"matrix_sha256":hashlib.sha256(raw.encode()).hexdigest()}))
if __name__=="__main__":main()
