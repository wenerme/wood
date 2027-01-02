#!/usr/bin/env python3
"""Isolated Main45 hook-only A/B reproduction; never replaces the strict receipt."""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess

HERE=Path(__file__).resolve().parent
DEFAULT_REPO=HERE.parents[2]
PKG=Path("examples/peg-wode-miniquery-main-generated")
KERNEL=Path("examples/peg-broader-bench-kernel/kernel.blood")
NATIVE=Path("examples/peg-broader-bench-native/main.blood")
EXPECTED_PREFLIGHT="001b050f3f1b6086d3ed4a62ca387af76e1022766925800181f09bc8f15b92b0"
EXPECTED_HOOKS="76c5957046c4574054164e7c5aca10bad26633cf554771d135d8535d2e08f735"
EXPECTED_GENERATED="903fbbe4817b8cb482f4977caea57b46249db1895127b57e9914eacfca86c037"

def require(c,m):
    if not c:raise RuntimeError(m)
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def dump(path,v):
    target=Path(path);tmp=target.with_suffix(target.suffix+".tmp")
    tmp.write_text(json.dumps(v,indent=2,sort_keys=True)+"\n");tmp.replace(target)
def utc():return datetime.now(timezone.utc).isoformat()
def tree(work):
    paths=[work/"workspace.blood",*sorted((work/"examples").rglob("*.blood"))]
    return {str(p.relative_to(work)):sha(p) for p in paths}
def hooks_block(s):
    a=s.index("priv fn chain_item(") if "priv fn chain_item(" in s else s.index("// Ownership-first experimental chain fold.")
    b=s.index("priv fn hook_case_when(",a)
    return s[:a],s[a:b],s[b:]
def tools(repo):
    spec=importlib.util.spec_from_file_location("main_bench",repo/"tools/peg-wode-bench/bench.py")
    obj=importlib.util.module_from_spec(spec);spec.loader.exec_module(obj)
    return obj
def verify_reference(repo,pre):
    mapping={"corpus_sha256":repo/"tools/peg-wode-bench/miniquery-main-corpus.json",
       "grammar_sha256":repo/"tools/peg-wode-miniquery-main/capture.peggy",
       "bindings_sha256":repo/"tools/peg-wode-miniquery-main/bindings.json",
       "host_script_sha256":repo/"tools/peg-wode-bench/host.cjs",
       "main_normalizer_sha256":repo/"tools/peg-wode-bench/miniquery-main-normalize.cjs",
       "reference_init_sha256":repo/"tools/peg-wode-miniquery-main/reference_init.peggy"}
    for key,p in mapping.items():require(sha(p)==pre[key],f"reference hash drift: {key}")

def prepare(a):
    work=a.work.resolve();out=a.out.resolve();repo=a.repo.resolve()
    require(not out.exists(),"choose a fresh output directory")
    ready=work/"preflight.json"
    require(sha(ready)==EXPECTED_PREFLIGHT,"not the reviewed exact Main45 preflight")
    pre=json.loads(ready.read_text())
    require(pre["suite"]=="wode-miniquery-main" and pre["passes"]==[],"unexpected preflight scope")
    require(pre["generated_source_sha256"]==EXPECTED_GENERATED and pre["hooks_sha256"]==EXPECTED_HOOKS,"unexpected baseline")
    require({*pre["before_timing_preflight"]}=={"native","node/js","node/wasm","bun/js","bun/wasm"},"missing baseline preflight")
    for key,p in [("generated_source_sha256",work/PKG/"generated.blood"),
                  ("hooks_sha256",work/PKG/"hooks.blood"),("expected_source_sha256",work/PKG/"expected.blood"),
                  ("oracle_test_source_sha256",work/PKG/"oracle.blood"),("generated_kernel_sha256",work/KERNEL),
                  ("generated_native_sha256",work/NATIVE)]:
        require(sha(p)==pre[key],f"retained source drift: {key}")
    verify_reference(repo,pre)
    old=(work/PKG/"hooks.blood").read_text();new=a.candidate_hooks.read_text()
    before,old_chain,after=hooks_block(old);candidate_before,new_chain,candidate_after=hooks_block(new)
    require(before==candidate_before and after==candidate_after and old_chain!=new_chain,"candidate changes outside chain fold")
    out.mkdir(parents=True)
    for name in ("baseline","candidate"):
        dst=out/name;dst.mkdir()
        shutil.copyfile(work/"workspace.blood",dst/"workspace.blood")
        shutil.copytree(work/"examples",dst/"examples")
        if name=="candidate":(dst/PKG/"hooks.blood").write_text(new)
    base_tree=tree(out/"baseline");candidate_tree=tree(out/"candidate")
    require(base_tree.keys()==candidate_tree.keys(),"source inventory drift")
    changes=[k for k in base_tree if base_tree[k]!=candidate_tree[k]]
    require(changes==[str(PKG/"hooks.blood")],"unexpected candidate changes")
    manifest={"suite":"wode-miniquery-main-hook-only-ab","preflight_source_sha256":sha(ready),
       "reference":pre,"sources":{"baseline":base_tree,"candidate":candidate_tree},
       "changed_source_paths":changes,"created_at_utc":utc(),"compiler_builds":False,"timed_samples":0}
    dump(out/"manifest.json",manifest)
    # Optional phase/count source preparations are separate from every timing executable.
    if a.phases:
        subprocess.run([os.sys.executable,str(HERE/"profile_sources.py"),str(out)],check=True)
    print(json.dumps({"out":str(out),"changed_source_paths":changes,
       "baseline_hooks_sha256":base_tree[changes[0]],"candidate_hooks_sha256":candidate_tree[changes[0]],
       "compiler_builds":False,"timed_samples":0}))

def inputs(a):
    out=a.out.resolve();repo=a.repo.resolve();m=json.loads((out/"manifest.json").read_text())
    for v,t in m["sources"].items():require(tree(out/v)==t,f"variant sources drift: {v}")
    verify_reference(repo,m["reference"])
    env=os.environ.copy()
    require(env.get("PEGGY_MODULE"),"PEGGY_MODULE must point to pinned Peggy 5.1.1")
    env.update({"BLOOD_TOOLCHAIN":"local","BLOOD_NO_VERDICT_CACHE":"1","BLOOD_JOBS":env.get("BLOOD_JOBS","2")})
    return out,repo,m,env,tools(repo)
def host_args(a,repo,mode,wasm=None,host="node"):
    cmd=[a.node if host=="node" else a.bun,repo/"tools/peg-wode-bench/host.cjs",mode,
        repo/"tools/peg-wode-bench/miniquery-main-corpus.json",repo/"tools/peg-wode-miniquery-main/capture.peggy"]
    if wasm is not None:cmd.append(wasm)
    return cmd
def exact_host(obj,expected,host):
    require(obj["exact_capture_preflight"] and obj["checksum_per_round"]==expected,"host parity/checksum drift")
    require(bool(obj["runtime"].get("bun"))==(host=="bun"),"wrong JS host")
def build(a):
    out,repo,m,env,b=inputs(a);pre=m["reference"]
    target=out/"build-preflight.json";require(not target.exists(),"preserve prior build preflight")
    version=b.run([a.blood,"--version"],out,env)[0].decode().strip()
    require(version==pre["blood"],"Blood toolchain differs")
    compiler={k:b.run([k,"--version"],out,env)[0].decode().splitlines()[0] for k in ("clang","wasm-ld")}
    require(compiler==pre["compiler"],"compiler differs")
    result={"blood":version,"compiler":compiler,"blood_jobs":env["BLOOD_JOBS"],"host":b.host_info(),
            "manifest_sha256":sha(out/"manifest.json"),"variants":{},"js_anchor":{},"timed_samples":0}
    for variant in ("baseline","candidate"):
        work=out/variant;dest=work/"target"
        native=dest/"native-bench";wasm=dest/"bench.wasm";provenance={}
        if variant=="baseline" and a.reuse_baseline_work:
            prior=a.reuse_baseline_work.resolve()
            require(sha(prior/"preflight.json")==EXPECTED_PREFLIGHT,"unreviewed baseline artifact source")
            require(tree(prior)==m["sources"]["baseline"],"prior artifact source tree differs")
            dest.mkdir(exist_ok=True)
            for fn,field in (("native-bench","native_sha256"),("bench.wasm","wasm_sha256")):
                retained=prior/"target"/fn;output=dest/fn
                expected=pre["artifacts"][field]
                require(sha(retained)==expected,"prior artifact hash mismatch")
                if output.exists():
                    require(sha(output)==expected,"existing baseline artifact differs")
                    provenance[fn]="existing byte-identical baseline artifact"
                else:
                    shutil.copyfile(retained,output);output.chmod(retained.stat().st_mode)
                    provenance[fn]="reused historical exact artifact"
                require(sha(output)==expected,"baseline copy hash mismatch")
            native_ns=wasm_ns=None
            provenance["prior_preflight_sha256"]=EXPECTED_PREFLIGHT
            provenance["note"]="No controlled baseline build timing; exact preflight rerun on these artifacts."
        else:
            dest.mkdir(exist_ok=False)
            _,native_ns=b.run([a.blood,"--frozen","build","wood.examples.peg_broader_bench_native.main","--release","-o",native],work,env)
            _,wasm_ns=b.run([a.blood,"--frozen","build","wood.examples.peg_broader_bench_kernel.bench_run","--release","--emit","cdylib","--target","wasm32-unknown-unknown","-o",wasm],work,env)
            provenance={"native-bench":"rebuilt from exact variant source","bench.wasm":"rebuilt from exact variant source"}
        b.run([native,"--preflight-only"],work,env)
        ready={"native":{"exact_capture_and_resource_preflight":True,"timed_samples":0}}
        for host in ("node","bun"):
            r=json.loads(b.run(host_args(a,repo,"wasm",wasm,host)+["--preflight-only"],work,env)[0])
            exact_host(r,pre["checksum_per_round"],host);require(not r["samples"],"preflight unexpectedly timed")
            ready[host+"/wasm"]={"runtime":r["runtime"],"exact_capture_preflight":True,"timed_samples":0}
        result["variants"][variant]={"artifacts":{"native_sha256":sha(native),"wasm_sha256":sha(wasm),
            "native_bytes":native.stat().st_size,"wasm_bytes":wasm.stat().st_size},
            "build_wall_ns":{"native":native_ns,"wasm":wasm_ns},"artifact_provenance":provenance,"preflight":ready}
    for host in ("node","bun"):
        r=json.loads(b.run(host_args(a,repo,"js",host=host)+["--preflight-only"],repo,env)[0])
        exact_host(r,pre["checksum_per_round"],host);require(not r["samples"],"preflight unexpectedly timed")
        result["js_anchor"][host]={"runtime":r["runtime"],"exact_capture_preflight":True,"timed_samples":0}
    dump(target,result);print(json.dumps(result))
def measure(a):
    out,repo,m,env,b=inputs(a);pre=m["reference"]
    ready_path=out/"build-preflight.json";ready=json.loads(ready_path.read_text())
    require(ready["manifest_sha256"]==sha(out/"manifest.json") and ready["timed_samples"]==0,"preflight drift")
    require(a.release_file.exists(),"explicit quiet-window release marker required")
    require(not (out/"receipt.json").exists(),"do not overwrite an existing receipt")
    for name,record in ready["variants"].items():
        require(set(record["preflight"])=={"native","node/wasm","bun/wasm"},"incomplete variant preflight")
        for label,proof in record["preflight"].items():
            require(proof["timed_samples"]==0 and proof.get("exact_capture_preflight",proof.get("exact_capture_and_resource_preflight")) is True,f"missing exact proof {label}")
        work=out/name
        for fn,key in [("native-bench","native_sha256"),("bench.wasm","wasm_sha256")]:
            require(sha(work/"target"/fn)==record["artifacts"][key],"artifact drift")
    require(set(ready["js_anchor"])=={"node","bun"},"missing JS preflight")
    require(all(x["timed_samples"]==0 and x["exact_capture_preflight"] is True for x in ready["js_anchor"].values()),"missing exact JS proof")
    order=["baseline/native","candidate/native","node/js","baseline/node/wasm","candidate/node/wasm",
           "bun/js","baseline/bun/wasm","candidate/bun/wasm"]
    result={"suite":m["suite"],"manifest_sha256":sha(out/"manifest.json"),"preflight_sha256":sha(ready_path),
            "build_preflight":ready,"groups":pre["group_names"],"counts":pre["corpus_counts"],
            "checksums":pre["checksum_per_round"],"scope":"exact one-hook-block A/B, same captures/inputs; internal WASM kernel, never host bridge",
            "timing_start_utc":utc(),"passes":[]}
    for run_order in (order,list(reversed(order))):
        verify_reference(repo,pre)
        for v,t in m["sources"].items():require(tree(out/v)==t,f"variant sources drift: {v}")
        for v,record in ready["variants"].items():
            for fn,key in [("native-bench","native_sha256"),("bench.wasm","wasm_sha256")]:
                require(sha(out/v/"target"/fn)==record["artifacts"][key],"artifact drift during measurement")
        run={"order":run_order,"measured_at_utc":utc(),"engines":{}}
        for label in run_order:
            print("Measuring",label,flush=True)
            parts=label.split("/")
            if parts[-1]=="native":
                work=out/parts[0]
                raw,rss=b.measured_process([work/"target/native-bench"],work,env)
                samples=[json.loads(line) for line in raw.decode().splitlines()]
                row={"samples":samples,"exact_capture_and_resource_preflight":True}
            else:
                if parts[-1]=="js":
                    host=parts[0];work=repo;mode="js";wasm=None;expected_runtime=ready["js_anchor"][host]["runtime"]
                else:
                    work=out/parts[0];host=parts[1];mode="wasm";wasm=work/"target/bench.wasm";expected_runtime=ready["variants"][parts[0]]["preflight"][host+"/wasm"]["runtime"]
                raw,rss=b.measured_process(host_args(a,repo,mode,wasm,host),work,env)
                row=json.loads(raw);exact_host(row,pre["checksum_per_round"],host)
                require(row["runtime"]==expected_runtime,"runtime drift since preflight");samples=row["samples"]
            require(len(samples)==7*len(pre["group_names"]),"sample count drift")
            for i in range(len(pre["group_names"])):
                group=[s for s in samples if s["mode"]==i]
                require(sorted(s["sample"] for s in group)==list(range(7)),"sample index drift")
                require(len({s["rounds"] for s in group})==1 and all(s["elapsed_ns"]>0 and s["rounds"]>0 for s in group),"invalid raw samples")
            row["summary"]=b.summary(samples,pre["corpus_counts"],pre["group_names"]);row["peak_rss_kib_sampled"]=rss
            run["engines"][label]=row
        result["passes"].append(run);dump(out/"receipt.partial.json",result)
    result["timing_end_utc"]=utc()
    # Compute paired by actual pass, not ratios of unrelated historical
    # receipts. Preserve each order, every group, every raw sample.
    result["ratios"]=[]
    for i,run in enumerate(result["passes"]):
        for engine in ("native","node/wasm","bun/wasm"):
            for group in result["groups"]:
                p=run["engines"]["baseline/"+engine]["summary"][group]["ns_per_input_p50"]
                q=run["engines"]["candidate/"+engine]["summary"][group]["ns_per_input_p50"]
                result["ratios"].append({"pass":i,"engine":engine,"group":group,
                    "baseline_p50_ns":p,"candidate_p50_ns":q,"baseline_over_candidate":p/q})
    dump(out/"receipt.json",result)
    print(out/"receipt.json")
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("mode",choices=("prepare","build","measure"));p.add_argument("--repo",type=Path,default=DEFAULT_REPO)
    p.add_argument("--out",type=Path,required=True);p.add_argument("--work",type=Path);p.add_argument("--candidate-hooks",type=Path)
    p.add_argument("--phases",action="store_true")
    p.add_argument("--reuse-baseline-work",type=Path,help="only the exact reviewed historical Main baseline scratch; rerun preflight, no build timing")
    p.add_argument("--blood",default=os.environ.get("BLOOD_BIN","blood"))
    p.add_argument("--node",default="node");p.add_argument("--bun",default="bun")
    p.add_argument("--release-file",type=Path)
    a=p.parse_args()
    if a.mode=="prepare":
        if not a.work or not a.candidate_hooks:p.error("prepare requires --work and --candidate-hooks")
        prepare(a)
    elif a.mode=="build":build(a)
    else:
        if not a.release_file:p.error("measure requires --release-file")
        measure(a)
if __name__=="__main__":main()
