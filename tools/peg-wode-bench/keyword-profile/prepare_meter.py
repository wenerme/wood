#!/usr/bin/env python3
"""Extend prior exact Main45 site meter to classify real reserved calls."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
from prepare import OLD_BLOCK_SHA, digest

PKG=Path("examples/peg-wode-miniquery-main-generated")
KERNEL=Path("examples/peg-broader-bench-kernel/kernel.blood")
APP=Path("examples/peg-main-sites/main.blood")
FIELDS=("reserved_calls","reserved_valid_labels","reserved_units",
        "reserved_len_eligible","reserved_non_ascii","reserved_hits")

def replace(text,old,new):
    assert text.count(old)==1,old
    return text.replace(old,new)

def block(text):
    start=text.index("priv fn hook_reserved(")
    end=text.index("\n}\n",start)+2
    return start,end,text[start:end]

def prepare(source, candidate, dest, packed):
    assert not dest.exists()
    dest.mkdir()
    shutil.copyfile(source/"workspace.blood",dest/"workspace.blood")
    shutil.copytree(source/"examples",dest/"examples")
    g=dest/PKG/"generated.blood"
    h=dest/PKG/"hooks.blood"
    k=dest/KERNEL
    app=dest/APP
    s=g.read_text()
    # Older source-only instrumentation inserted four counters immediately
    # before inline fail statements; separate the original statement.
    marker="+1u64fail .SemanticHookFailed}"
    assert s.count(marker)==4
    s=s.replace(marker,"+1u64;fail .SemanticHookFailed}")
    # No ambient meter, no host capabilities, no extra charged steps. Count
    # classification outside the predicate, never time this build.
    s=replace(s,"site_chain_appends:u64=0 }",
              "site_chain_appends:u64=0, "+", ".join(f"site_{x}:u64=0" for x in FIELDS)+" }")
    s=replace(s,"pub chain_appends:u64=0 }",
              "pub chain_appends:u64=0, "+", ".join(f"pub {x}:u64=0" for x in FIELDS)+" }")
    s=replace(s,"chain_appends:budget.site_chain_appends}",
              "chain_appends:budget.site_chain_appends,"+",".join(f"{x}:budget.site_{x}" for x in FIELDS)+"}")
    s=replace(s,"    if hook_reserved(input,p,labels){return .None}",
    """    budget.site_reserved_calls=budget.site_reserved_calls+1u64
    if labels.len()==1u64&&labels[0].name==[110u16,97u16,109u16,101u16]{
        if labels[0].value is .Text{units}{
            budget.site_reserved_valid_labels=budget.site_reserved_valid_labels+1u64
            budget.site_reserved_units=budget.site_reserved_units+units.len()
            if units.len()>=2u64&&units.len()<=7u64{
                budget.site_reserved_len_eligible=budget.site_reserved_len_eligible+1u64
            }
            let non_ascii=false
            for unit in units{if unit>127u16{non_ascii=true}}
            if non_ascii{budget.site_reserved_non_ascii=budget.site_reserved_non_ascii+1u64}
        }
    }
    if hook_reserved(input,p,labels){
        budget.site_reserved_hits=budget.site_reserved_hits+1u64
        return .None
    }""")
    s=replace(s,"    MainProfile{accepted,","    assert budget.site_charged_steps==limits.max_steps-budget.remaining\n    MainProfile{accepted,")
    g.write_text(s)
    old=h.read_text()
    start,end,oldblock=block(old)
    assert digest(oldblock.encode())==OLD_BLOCK_SHA
    if packed:
        new=(candidate/PKG/"hooks.blood").read_text()
        # The candidate source includes the private helper immediately before
        # the original predicate. Preserve all unrelated metered hook code.
        newstart=new.index("priv fn reserved_ascii_keyword(")
        _,newend,_=block(new)
        old=old[:start]+new[newstart:newend]+old[end:]
        h.write_text(old)
    s=k.read_text()
    s=replace(s,"for c in cases(group){let r:Result<",
              "for c in cases(group){if c.start!=0u8{return .None};let r:Result<")
    k.write_text(s)
    s=app.read_text()
    s=replace(s,"[1u32,5u32,6u32,7u32,8u32]","[0u32,1u32,2u32,3u32,4u32,5u32,6u32,7u32,8u32]")
    oldline=next(x for x in s.splitlines() if 'std.sys.Stdio.write_out' in x)
    extra=[f"            let {x}=std.text.show(v.{x})" for x in FIELDS]
    extra.append('            let accepted=if v.accepted{"true"}else{"false"}')
    tail=","+",".join('\\\"'+x+'\\\":$'+x for x in (*FIELDS,"accepted"))
    line=oldline.replace('}\\n")?',tail+'}\\n")?')
    assert line!=oldline
    s=replace(s,oldline,"\n".join(extra+[line]))
    app.write_text(s)
    return {str(p.relative_to(dest)):hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(dest.rglob("*.blood"))}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--sites",type=Path,required=True)
    p.add_argument("--candidate",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    assert not a.out.exists()
    a.out.mkdir(parents=True)
    variants={kind:prepare(a.sites,a.candidate,a.out/kind,kind=="packed")
              for kind in ("baseline","packed")}
    m=dict(source_only=True,compiler_builds=False,timed_samples=0,
           comparison="ownership-optimized baseline vs packed ASCII keyword experiment",
           fields=list(FIELDS),variants=variants,
           corpus_groups=[283,242,41,94,189,48,6,6,6])
    (a.out/"meter-source-manifest.json").write_text(json.dumps(m,indent=2,sort_keys=True)+"\n")
    print(json.dumps(m,indent=2))
if __name__=="__main__":main()
