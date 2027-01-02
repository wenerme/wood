#!/usr/bin/env python3
"""Recover unmetered Main45 source A/B from the durable ownership receipt."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import types

PKG = Path("examples/peg-wode-miniquery-main-generated")
MANIFEST_SHA = "941d2ccdd66be0778c8927b3019ba2d306bef3f8eeea07813e19e46c422489c8"
PREFLIGHT_SHA = "6f22ac5d4e4bd5d4ca072a237d0909a5adbc2b91d9925c48ff1d3367d908e5ab"
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def tree(p):
    return {str(f.relative_to(p)):sha(f) for f in [p/"workspace.blood",*sorted((p/"examples").rglob("*.blood"))]}
def load(path,name):
    spec=importlib.util.spec_from_file_location(name,path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module
def split(s,packed):
    start=s.index("priv fn reserved_ascii_keyword(" if packed else "priv fn hook_reserved(")
    pred=s.index("priv fn hook_reserved(")
    end=s.index("\n}\n",pred)+2
    return s[:start],s[start:end],s[end:]
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo",type=Path,required=True)
    p.add_argument("--candidate",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    repo=a.repo.resolve();out=a.out.resolve();candidate=a.candidate.resolve()
    assert not out.exists()
    benchdir=repo/"tools/peg-wode-bench"
    mp=benchdir/"main-profile/ownership-ab-manifest.json"
    bp=benchdir/"main-profile/ownership-ab-preflight.json"
    assert sha(mp)==MANIFEST_SHA and sha(bp)==PREFLIGHT_SHA
    m=json.loads(mp.read_text());pre=m["reference"]
    corpus=benchdir/"miniquery-main-corpus.json"
    assert sha(corpus)==pre["corpus_sha256"]
    for name,key in [("capture.peggy","grammar_sha256"),("bindings.json","bindings_sha256"),
                     ("reference_init.peggy","reference_init_sha256")]:
        assert sha(repo/"tools/peg-wode-miniquery-main"/name)==pre[key]
    existing=repo/PKG
    for file in existing.glob("*.blood"):
        assert sha(file)==m["sources"]["candidate"][str(file.relative_to(repo))]
    b=load(benchdir/"bench.py","keyword_bench")
    ref=json.loads(corpus.read_text())
    cases=ref["cases"];base=cases[:ref["baseCount"]]
    selected=b.selected_groups(ref,b.MAIN_SUITE)
    totals=[sum(b.checksum(c["value"]) if c["accepted"] else 31 for c in g) for g in selected]
    counts=list(map(len,selected))
    assert len(cases)==301 and len(base)==283
    assert totals==pre["checksum_per_round"] and counts==pre["corpus_counts"]
    # Render the original benchmark templates only. The historical generic
    # validate_inputs path pins the pre-ownership hook; this explicit
    # source recovery instead pins the full ownership candidate source tree
    # and its durable exact preflight above. No timing or compilation.
    grammar=repo/"tools/peg-wode-miniquery-main/capture.peggy"
    source=existing/"generated.blood"
    oracle=repo/"tools/peg-wode-miniquery-full/oracle.cjs"
    b.validate_inputs=lambda *_:(grammar,oracle,corpus,source,ref,cases,base,selected,totals,counts)
    out.mkdir()
    r=b.prepare(b.MAIN_SUITE,types.SimpleNamespace(scratch=out,prepare_sources_only=True),{}, {})
    work=Path(r["work"])
    assert tree(work)==m["sources"]["candidate"],"historical source reconstruction differs"
    work.rename(out/"baseline")
    shutil.copytree(out/"baseline",out/"packed")
    old=(out/"baseline"/PKG/"hooks.blood").read_text()
    new=(candidate/PKG/"hooks.blood").read_text()
    before,block,after=split(old,False);before2,block2,after2=split(new,True)
    assert before==before2 and after==after2 and block!=block2
    (out/"packed"/PKG/"hooks.blood").write_text(new)
    trees={name:tree(out/name) for name in ("baseline","packed")}
    changed=[k for k in trees["baseline"] if trees["baseline"][k]!=trees["packed"][k]]
    assert changed==[str(PKG/"hooks.blood")]
    result={"source_only":True,"compiler_builds":False,"timed_samples":0,
            "prior_manifest_sha256":sha(mp),"prior_preflight_sha256":sha(bp),
            "historical_native_artifact_sha256":json.loads(bp.read_text())["variants"]["candidate"]["artifacts"]["native_sha256"],
            "historical_native_artifact_reused":False,
            "sources":trees,"changed_source_paths":changed,"corpus_sha256":sha(corpus),
            "groups":pre["group_names"],"cases":counts,"checksums":totals,
            "scope":"exact Main45 capture+checksum, unmetered Native-only; both artifacts must be newly built"}
    (out/"native-ab-manifest.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print(json.dumps({"source_recovery":"exact","changed":changed,"source_only":True}))
if __name__=="__main__":main()
