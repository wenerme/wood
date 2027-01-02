#!/usr/bin/env python3
"""Render scratch-only phase and semantic-site instrumentation workspaces."""
import hashlib
import json
from pathlib import Path
import re
import shutil
import sys

PKG=Path("examples/peg-wode-miniquery-main-generated")
KERNEL=Path("examples/peg-broader-bench-kernel/kernel.blood")
NS="wood.examples.peg_wode_miniquery_main_generated"
KNS="wood.examples.peg_broader_bench_kernel"
FIELDS=("charge_calls","charged_steps","max_depth","recognizer_entries","capture_entries","hook_calls",
 "text_vectors","text_units","capture_vecs","capture_pushes","label_vecs","label_pushes",
 "chain_calls","chain_tail_items","chain_label_clone_nodes","chain_head_clone_nodes","chain_right_clone_nodes",
 "chain_prior_clone_calls","chain_prior_clone_slots","chain_prior_clone_nodes","chain_moved_children","chain_appends")

def check(c,m):
    if not c:raise RuntimeError(m)
def replace(s,old,new,count=None):
    n=s.count(old);check(n>0 and (count is None or n==count),f"source shape {old}: {n}")
    return s.replace(old,new)
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def instrument(g,h,variant):
    # PegBudget already runs through every recursive call. Add counters to
    # that local scratch state only; no ambient mutable globals or FFI.
    g=replace(g,"priv struct PegBudget { remaining:u64, max_depth:u64 }",
      "priv struct PegBudget { remaining:u64, max_depth:u64, "+", ".join(f"site_{f}:u64=0" for f in FIELDS)+" }",1)
    g=replace(g,"budget.remaining=budget.remaining-cost",
      "budget.remaining=budget.remaining-cost;budget.site_charge_calls=budget.site_charge_calls+1u64;budget.site_charged_steps=budget.site_charged_steps+cost;if depth>budget.site_max_depth{budget.site_max_depth=depth}",1)
    for prefix,field,n in [("e","recognizer_entries",442),("c","capture_entries",442)]:
        g,c=re.subn(r"(priv fn peg_"+prefix+r"\d+\([^\n]+\)\s*->[^{}\n]+fails \{RecognitionError\}\{)",r"\1\n    budget.site_"+field+"=budget.site_"+field+"+1u64",g)
        check(c==n,f"{prefix} entry sites: {c}")
    g=replace(g,"let units=Vec.new<u16>();for k in pos..end{units.push(input[k])}",
       "budget.site_text_vectors=budget.site_text_vectors+1u64;budget.site_text_units=budget.site_text_units+end-pos;let units=Vec.new<u16>();for k in pos..end{units.push(input[k])}",1)
    g=replace(g,"let items=Vec.new<Capture>()","budget.site_capture_vecs=budget.site_capture_vecs+1u64;let items=Vec.new<Capture>()",70)
    g,n=re.subn(r"(items\.push\(move next(?:\d+)?\.value\))",r"budget.site_capture_pushes=budget.site_capture_pushes+1u64;\1",g)
    check(n>0,"missing capture pushes")
    g,n=re.subn(r"(let (?:labels|local)=Vec\.new<NamedCapture>\(\))",r"budget.site_label_vecs=budget.site_label_vecs+1u64;\1",g)
    check(n==42,f"label constructors: {n}")
    g,n=re.subn(r"((?:labels|local)\.push\(NamedCapture)",r"budget.site_label_pushes=budget.site_label_pushes+1u64;\1",g)
    check(n==41,f"label pushes: {n}")
    g,n=re.subn(r"(^    )(let \.Some\(value\)=hook_[a-z_]+\(|if hook_reserved\()",r"\1budget.site_hook_calls=budget.site_hook_calls+1u64\n\1\2",g,flags=re.M)
    check(n==43,f"semantic hook sites: {n}")
    g=replace(g,"hook_chain(input,pos,p,move labels)","hook_chain(input,pos,p,move labels,mut budget)",4)
    h=replace(h,"priv fn hook_chain(input:Vec<u16>,start:u64,end:u64,move labels:Vec<NamedCapture>)->Option<Capture>{",
      "priv fn hook_chain(input:Vec<u16>,start:u64,end:u64,move labels:Vec<NamedCapture>,mut budget:PegBudget)->Option<Capture>{\n    budget.site_chain_calls=budget.site_chain_calls+1u64",1)
    if variant=="baseline":
        h=replace(h,"priv fn chain_item(move left:Capture,op:Vec<u16>,move right:Capture)->Option<Capture>{",
          "priv fn chain_item(move left:Capture,op:Vec<u16>,move right:Capture,mut budget:PegBudget)->Option<Capture>{",1)
        h=replace(h,"let next=children.clone()",
          "budget.site_chain_prior_clone_calls=budget.site_chain_prior_clone_calls+1u64\n                    budget.site_chain_prior_clone_slots=budget.site_chain_prior_clone_slots+children.len()\n                    for child in children{budget.site_chain_prior_clone_nodes=budget.site_chain_prior_clone_nodes+profile_nodes(child)}\n                    let next=children.clone()",1)
        h=replace(h,"    let left=values[0].clone()","    budget.site_chain_label_clone_nodes=budget.site_chain_label_clone_nodes+profile_nodes(values[0])+profile_nodes(values[1])\n    budget.site_chain_head_clone_nodes=budget.site_chain_head_clone_nodes+profile_nodes(values[0])\n    let left=values[0].clone()",1)
        h=replace(h,"    let .List{items}=values[1] else {return .None}\n    for item in items{",
          "    let .List{items}=values[1] else {return .None}\n    budget.site_chain_tail_items=budget.site_chain_tail_items+items.len()\n    for item in items{",1)
        h=replace(h,"let .Some(next)=chain_item(move left,op,parts[3].clone())",
          "budget.site_chain_right_clone_nodes=budget.site_chain_right_clone_nodes+profile_nodes(parts[3])\n        let .Some(next)=chain_item(move left,op,parts[3].clone(),mut budget)",1)
    else:
        h=replace(h,"    let .List{items}=move tail.value else{return .None}",
          "    let .List{items}=move tail.value else{return .None}\n    budget.site_chain_tail_items=budget.site_chain_tail_items+items.len()",1)
        h=replace(h,"for child in move previous{children.push(move child)}",
          "budget.site_chain_moved_children=budget.site_chain_moved_children+previous.len();for child in move previous{children.push(move child)}",1)
        h=replace(h,"            children.push(move right)","            budget.site_chain_appends=budget.site_chain_appends+1u64;children.push(move right)",1)
    h+="""
/// Count recursive Capture nodes at an explicitly cloned semantic site.
/// This deliberately traverses the value and is never timed.
priv fn profile_nodes(value:Capture)->u64 {
    let total=1u64
    if value is .List{items}{for item in items{total=total+profile_nodes(item)}}
    total
}
"""
    g+="\n@derive(Copy)\npub struct MainProfile { pub accepted:bool=false, "+", ".join("pub "+f+":u64=0" for f in FIELDS)+" }\n"
    g+="""
pub fn profile_main(input:Vec<u16>,capture:bool)->MainProfile fails {RecognitionError}{
    let limits=RecognitionLimits.defaults()
    if input.len()>limits.max_input_units{fail .InputLimit}
    let budget=PegBudget{remaining:limits.max_steps,max_depth:limits.max_depth}
    let accepted=if capture{
        let found=peg_cr0(input,0u64,1u64,mut budget)?
        if found is .Some(value){value.end==input.len()}else{false}
    }else{peg_r0(input,0u64,1u64,mut budget)?==.Some(input.len())}
    MainProfile{accepted,"""+",".join(f+":budget.site_"+f for f in FIELDS)+"}\n}\n"
    return g,h

def package(path,ns,caps):
    path.mkdir()
    (path/"package.blood").write_text(f'Package {{\\n name:"{ns}"\\n version:"0.1.0"\\n src:"."\\n caps:[{caps}]\\n test_caps:[]\\n deps:[Dep{{name:"{KNS}",caps:[]}}]\\n}}\\n'.replace("\\n","\n"))
def copy_variant(root,variant,name):
    dest=root/name
    check(not dest.exists(),"choose fresh profile destination")
    dest.mkdir();shutil.copyfile(root/variant/"workspace.blood",dest/"workspace.blood")
    shutil.copytree(root/variant/"examples",dest/"examples")
    return dest
def phase(root,variant,pre):
    dest=copy_variant(root,variant,"phase-"+variant)
    with (dest/KERNEL).open("a") as f:
        f.write("""
/// Same parser API, same exact cases. Recognition still executes semantic
/// actions and capture-valued predicates in the scoped generated solver.
pub fn phase_run(rounds:u32,group:u32,mode:u32)->u64{
    if mode==2u32{return run(rounds,group)}
    let selected=cases(group);let sum=0u64
    let limits=@@NS@@.RecognitionLimits.defaults()
    for _ in 0u32..rounds{for c in selected{
        let yes=if mode==0u32{
            let r:Result<bool,@@NS@@.RecognitionError> = try @@NS@@.recognize_with(c.units,start_name(c.start),limits)
            let .Ok{value}=r else{return 18446744073709551615u64};value
        }else{
            let r:Result<Option<@@NS@@.Capture>,@@NS@@.RecognitionError> = try @@NS@@.parse_capture_with(c.units,start_name(c.start),limits)
            let .Ok{value}=r else{return 18446744073709551615u64};value.is_some()
        }
        if yes!=c.accepted{return 18446744073709551615u64}
        if yes{sum=sum+1u64}
    }}
    sum
}
pub fn phase_accepted(group:u32)->u64{
    let n=0u64
    for c in cases(group){if c.accepted{n=n+1u64}}
    n
}
pub fn phase_prepare(group:u32)->Option<Vec<Option<@@NS@@.Capture>>>{
    let result=Vec.new<Option<@@NS@@.Capture>>()
    let limits=@@NS@@.RecognitionLimits.defaults()
    for c in cases(group){
        let r:Result<Option<@@NS@@.Capture>,@@NS@@.RecognitionError> = try @@NS@@.parse_capture_with(c.units,start_name(c.start),limits)
        let .Ok{value}=r else{return .None}
        if value.is_some()!=c.accepted{return .None}
        result.push(move value)
    }
    .Some(move result)
}
pub fn phase_checksum(rounds:u32,prepared:Vec<Option<@@NS@@.Capture>>)->u64{
    let sum=0u64
    for _ in 0u32..rounds{for c in prepared{
        sum=sum+match c{.Some(v)=>checksum(v),.None=>31u64}
    }}
    sum
}
""".replace("@@NS@@",NS))
    app=dest/"examples/peg-main-phase";package(app,"wood.examples.peg_main_phase",".Clock,.Stdio")
    totals=",".join(str(n)+"u64" for n in pre["checksum_per_round"])
    (app/"main.blood").write_text("""
namespace wood.examples.peg_main_phase
pub fn main()->u8 needs {std.sys.Clock,std.sys.Stdio} fails {std.sys.IoError}{
    if !@@KNS@@.verify(){return 2u8}
    let totals:Vec<u64>=[@@TOTALS@@]
    for group in [1u32,5u32,6u32,7u32,8u32]{
        let accepted=@@KNS@@.phase_accepted(group)
        let .Some(prepared)=@@KNS@@.phase_prepare(group) else{return 3u8}
        for mode in [0u32,1u32,2u32,3u32]{
            let expected=if mode<2u32{accepted}else{totals[group.to_u64()]}
            let rounds=1u32
            while true{
                let before=std.sys.Clock.now()
                let sum=if mode==3u32{@@KNS@@.phase_checksum(rounds,prepared)}else{@@KNS@@.phase_run(rounds,group,mode)}
                let ns=std.sys.Clock.now()-before
                if sum!=expected*rounds.to_u64(){return 1u8}
                if ns>=100000000u64||rounds>=65536u32{break}
                rounds=rounds*2u32
            }
            for sample in 0u32..9u32{
                let before=std.sys.Clock.now()
                let sum=if mode==3u32{@@KNS@@.phase_checksum(rounds,prepared)}else{@@KNS@@.phase_run(rounds,group,mode)}
                let ns=std.sys.Clock.now()-before
                if sum!=expected*rounds.to_u64(){return 1u8}
                if sample>=2u32{
                    let g=std.text.show(group);let m=std.text.show(mode);let r=std.text.show(rounds);let n=std.text.show(ns);let i=std.text.show(sample-2u32)
                    std.sys.Stdio.write_out("{\\\"group\\\":$g,\\\"phase\\\":$m,\\\"rounds\\\":$r,\\\"elapsed_ns\\\":$n,\\\"sample\\\":$i}\\n")?
                }
            }
        }
    }
    0u8
}
""".replace("@@KNS@@",KNS).replace("@@TOTALS@@",totals))
    return dest
def sites(root,variant):
    dest=copy_variant(root,variant,"sites-"+variant)
    g=dest/PKG/"generated.blood";h=dest/PKG/"hooks.blood"
    a,b=instrument(g.read_text(),h.read_text(),variant);g.write_text(a);h.write_text(b)
    with (dest/KERNEL).open("a") as f:
        f.write("\npub fn site_rows(group:u32,capture:bool)->Option<Vec<"+NS+".MainProfile>>{\n")
        f.write("    let result=Vec.new<"+NS+".MainProfile>()\n")
        f.write("    for c in cases(group){let r:Result<"+NS+".MainProfile,"+NS+".RecognitionError> = try "+NS+".profile_main(c.units,capture);let .Ok{value}=r else{return .None};if value.accepted!=c.accepted{return .None};result.push(value)}\n    .Some(move result)\n}\n")
    app=dest/"examples/peg-main-sites";package(app,"wood.examples.peg_main_sites",".Stdio")
    lines=["namespace wood.examples.peg_main_sites","pub fn main()->u8 needs {std.sys.Stdio} fails {std.sys.IoError}{",
      "    if !"+KNS+".verify(){return 2u8}",
      "    for group in [1u32,5u32,6u32,7u32,8u32]{for cap in [false,true]{",
      "        let .Some(rows)="+KNS+".site_rows(group,cap) else{return 1u8}",
      "        for i in 0u64..rows.len(){let v=rows[i];let g=std.text.show(group);let idx=std.text.show(i);let c=if cap{\"true\"}else{\"false\"}"]
    for field in FIELDS:lines.append("            let "+field+"=std.text.show(v."+field+")")
    encoded=','.join('\\"'+field+'\\":$'+field for field in FIELDS)
    lines+=['            std.sys.Stdio.write_out("{\\"group\\":$g,\\"index\\":$idx,\\"capture\\":$c,'+encoded+'}\\n")?',
        "        }","    }}","    0u8","}"]
    (app/"main.blood").write_text("\n".join(lines)+"\n")
    return dest
def main():
    root=Path(sys.argv[1]).resolve();manifest=json.loads((root/"manifest.json").read_text())
    result={}
    for v in ("baseline","candidate"):
        a=phase(root,v,manifest["reference"]);b=sites(root,v)
        result[v]={"phase_kernel_sha256":sha(a/KERNEL),"site_generated_sha256":sha(b/PKG/"generated.blood"),
                   "site_hooks_sha256":sha(b/PKG/"hooks.blood")}
    (root/"profile-source-manifest.json").write_text(json.dumps({"source_only":True,"compiler_builds":False,"timed_samples":0,"variants":result},indent=2)+"\n")
    print(json.dumps(result))
if __name__=="__main__":main()
