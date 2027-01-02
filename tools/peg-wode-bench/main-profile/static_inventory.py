#!/usr/bin/env python3
"""Static/control-input analysis, not executed parser or allocation counters."""
import argparse
import hashlib
import json
from pathlib import Path
import re

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def metric(v):
    kind=v["kind"]
    if kind=="list":
        children=[metric(x) for x in v["items"]]
        return {"nodes":1+sum(x["nodes"] for x in children),
                "text_units":sum(x["text_units"] for x in children),
                "child_slots":len(children)+sum(x["child_slots"] for x in children)}
    return {"nodes":1,"text_units":len(v["units"]) if kind=="text" else 0,"child_slots":0}

def text(v):
    if v["kind"]!="text":
        return None
    return "".join(chr(u) for u in v["units"])

def clone_sites(source):
    sites=[]
    for n,line in enumerate(source.splitlines(),1):
        for match in re.finditer(r"\.clone\(\)",line):
            sites.append({"line":n,"column":match.start()+1,"source":line.strip()})
    return sites

def inventory(generated,hooks,corpus,candidate=None):
    source=generated.read_text()
    raw=json.loads(corpus.read_text())
    assert raw["allowedStarts"]==["Main"] and raw["baseCount"]==283
    base=raw["cases"][:283];extensions=raw["cases"][283:]
    assert len(extensions)==18
    # Static count of source locations, not number of executions.
    sites={
      "recognizer_rule_functions":len(re.findall(r"^priv fn peg_r\d+\(",source,re.M)),
      "recognizer_expression_functions":len(re.findall(r"^priv fn peg_e\d+\(",source,re.M)),
      "capture_rule_functions":len(re.findall(r"^priv fn peg_cr\d+\(",source,re.M)),
      "capture_expression_functions":len(re.findall(r"^priv fn peg_c\d+\(",source,re.M)),
      "nested_semantic_functions":len(re.findall(r"^priv fn peg_n\d+\(",source,re.M)),
      "charge_call_sites":source.count("peg_charge(")-1,
      "semantic_hook_call_sites":len(re.findall(r"\bhook_[a-z_]+\(",source)),
      "recognizer_to_capture_action_sites":len(re.findall(r"let \.Some\(found\)=peg_c\d+\(input,pos,depth\+1u64,mut budget\)\? else \{return \.None\};\.Some\(found.end\)",source)),
      "capture_vec_ctor_sites":source.count("Vec.new<Capture>()"),
      "named_label_vec_ctor_sites":source.count("Vec.new<NamedCapture>()"),
      "named_label_push_sites":len(re.findall(r"(?:labels|local)\.push\(NamedCapture",source)),
      "generated_clone_sites":clone_sites(source),
      "hook_clone_sites":clone_sites(hooks.read_text()),
    }
    if candidate:
        sites["candidate_hook_clone_sites"]=clone_sites(candidate.read_text())
    rows=[]
    for idx,c in enumerate(extensions):
        raw_text="".join(chr(x) for x in c["units"])
        row={"index":283+idx,"category":c["benchmarkGroup"],"input_units":len(c["units"]),
             "accepted":c["accepted"]}
        if c["accepted"]:
            row["returned_capture_tree"]=metric(c["value"])
        # Only these known syntactic controls are flat homogeneous top-level
        # chains in the benchmark source. A clone of previous children at
        # each append copies slots 2..n-1; AST trees alone cannot reconstruct
        # all speculative execution, so no counts for failed input.
        if c["benchmarkGroup"]=="long_accepted":
            if idx-6 in (0,1,5):  # six realistic rows precede long controls
                n={0:18,1:16,5:18}[idx-6]
                items=c["value"]["items"]
                assert text(items[0])=="logic"
                children=items[2]["items"]
                assert len(children)==n
                row["flat_chain_control"]={
                  "operands":n,"baseline_same_op_clone_invocations":n-2,
                  "baseline_previous_child_slots":sum(range(2,n)),
                  "baseline_previous_child_subtree_nodes":sum(sum(metric(x)["nodes"] for x in children[:k]) for k in range(2,n)),
                  "scope":"one successful top-level same-op fold, excludes backtracking, nested folds and other clones"
                }
        rows.append(row)
    return {
      "source_sha256":{"generated":sha(generated),"hooks":sha(hooks),"corpus":sha(corpus),
      **({"candidate_hooks":sha(candidate)} if candidate else {})},
      "base_returned_accepted_tree_totals":{k:sum(metric(c["value"])[k] for c in base if c["accepted"]) for k in ("nodes","text_units","child_slots")},
      "static_sites":sites,"extension_controls":rows,
      "limitations":["No compiler, parser execution, timing, allocation or runtime site counts.",
         "Static clone slot/node arithmetic applies only to a successful known flat fold; implicit ownership copies and speculative parse work not counted.",
         "Recognition in scoped solver executes semantic actions through capture functions; it is not a syntax-only phase."]
    }

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--generated",type=Path,required=True);p.add_argument("--hooks",type=Path,required=True)
    p.add_argument("--corpus",type=Path,required=True);p.add_argument("--candidate",type=Path)
    args=p.parse_args()
    print(json.dumps(inventory(args.generated,args.hooks,args.corpus,args.candidate),indent=2))
if __name__=="__main__":
    main()
