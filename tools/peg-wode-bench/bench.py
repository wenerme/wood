#!/usr/bin/env python3
"""Pinned Wode rule-family exact normalized capture benchmarks; previous baselines untouched."""
import argparse
from datetime import datetime, timezone
import gzip
import importlib.util
import json
import math
import os
from pathlib import Path
import shutil
import statistics
import tempfile

ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("peg_bench_helpers",ROOT/"tools/peg-bench/bench.py")
base=importlib.util.module_from_spec(spec);spec.loader.exec_module(base)
run,sha,package,measured_process,host_info=base.run,base.sha,base.package,base.measured_process,base.host_info
SUITES={"wode-string":(475,283,"d47f8aa90ef20af17db201df2c75184b55617e1f2e228541aff724949592a6c0"),
        "wode-logic":(184,57,"4e72206060306f876402a0a137fd5649d97c1135074d8fef6fd346473bb440b0"),
        "wode-boundary":(216,94,"6109804a7d5a858d800a1bbbdd5ce6066d2d1483fa819305e7557b732661c034")}
BASELINE="c70c35a542c1967ff33cc2b97375acc60fe3a186"
NAMES=("mixed","accepted_only","rejected_only","short_base","long_base","extended_accepted","extended_rejected")
def selected_groups(ref,suite):
    base=ref["cases"][:ref.get("baseCount",len(ref["cases"]))]
    long=ref["cases"][len(base):]
    threshold=3 if suite=="wode-string" else 8
    groups=[base,[c for c in base if c["accepted"]],[c for c in base if not c["accepted"]],
            [c for c in base if len(c["units"])<=threshold],[c for c in base if len(c["units"])>threshold]]
    if long: groups.extend([[c for c in long if c["accepted"]],[c for c in long if not c["accepted"]]])
    return groups


def checksum(v):
    k=v["kind"]
    if k=="text":return 11+len(v["units"])+sum(v["units"])
    if k=="list":return 17+len(v["items"])+sum(checksum(item) for item in v["items"])
    if k=="null":return 23
    if k=="undefined":return 29
    if k=="integer":return 37+v["value"]
    raise ValueError(k)


def summary(samples,counts):
    out={}
    for mode,count in enumerate(counts):
        selected=[s for s in samples if s["mode"]==mode];assert len(selected)==7
        values=sorted(s["elapsed_ns"]/(s["rounds"]*count) for s in selected)
        out[NAMES[mode]]={"cases_per_round":count,"samples":len(values),"ns_per_input_p50":statistics.median(values),
                         "ns_per_input_p95_nearest_rank":values[math.ceil(.95*len(values))-1],
                         "ns_per_input_min":values[0],"ns_per_input_max":values[-1],
                         "inputs_per_second_at_p50":1e9/statistics.median(values),"rounds":selected[0]["rounds"]}
    return out


def prepare(suite,args,env,common):
    total,accepted,gen_hash=SUITES[suite]
    grammar=ROOT/f"tools/peg-{suite}/capture.peggy"
    oracle=ROOT/f"tools/peg-{suite}/oracle.cjs"
    corpus=HERE/f"{suite.removeprefix('wode-')}-corpus.json"
    source=ROOT/f"examples/peg-{suite}-generated/generated.blood"
    assert sha(source)==gen_hash,f"{suite} generated source drift; review baseline"
    ref=json.loads(corpus.read_text())
    official=json.loads(run([args.node,oracle,"--corpus"],ROOT,env)[0])
    assert ref==official,f"{suite} official corpus drift"
    cases=ref["cases"];base_cases=cases[:ref.get("baseCount",len(cases))]
    assert len(base_cases)==total and sum(c["accepted"] for c in base_cases)==accepted
    selected=selected_groups(ref,suite)
    totals=[sum(checksum(c["value"]) if c["accepted"] else 31 for c in group) for group in selected]
    counts=[len(group) for group in selected]
    group_masks=[sum(1<<i for i,g in enumerate(selected) if c in g) for c in cases]
    work=Path(tempfile.mkdtemp(prefix=f"wood-{suite}-bench.",dir=args.scratch)).resolve()
    (work/"workspace.blood").write_text('Workspace { members:["pkg/**","examples/*"], toolchain:"0.0.30" }\n')
    shutil.copytree(ROOT/"pkg/peg",work/"pkg/peg")
    shutil.copytree(ROOT/f"examples/peg-{suite}-probe",work/f"examples/peg-{suite}-probe")
    shutil.copytree(source.parent,work/f"examples/peg-{suite}-generated")
    namespace=f"wood.examples.peg_{suite.replace('-','_')}_generated"
    kernel=work/"examples/peg-broader-bench-kernel"
    package(kernel,"wood.examples.peg_broader_bench_kernel",deps=f'Dep{{name:"{namespace}",caps:[]}}',
            ffi=' ffi:Ffi{symbols:["wood_peg_broader_bench_run","wood_peg_broader_bench_verify"]}')
    def val(v):
        k=v["kind"]
        if k=="text": return ".Text{units:["+ ",".join(f"{u}u16" for u in v["units"])+"]}"
        if k=="list":return ".List{items:["+",".join(val(x) for x in v["items"])+"]}"
        if k=="integer":return f'.Integer{{value:{v["value"]}i64}}'
        return ".Null" if k=="null" else ".Undefined"
    def row(c,i):
        return "        InputCase{units:["+",".join(f"{n}u16" for n in c["units"])+f"],mask:{group_masks[i]}u32,start:{c['start']}u8,accepted:{str(c['accepted']).lower()}}},"
    rows=[row(c,i) for i,c in enumerate(cases)]
    extended="\n".join("        ExtendedCase{input:"+row(c,i).strip().rstrip(",")+",value:"+
      (f".Some({val(c['value'])})" if c['accepted'] else ".None")+"}," for i,c in enumerate(cases) if i>=len(base_cases))
    starts="\n".join(f"{i}u8=>.Some(["+",".join(f"{ord(u)}u16" for u in name)+"]),"
                    for i,name in enumerate(ref["allowedStarts"]))
    groups=[rows[i:i+32] for i in range(0,len(rows),32)]
    group_src="".join(f"priv fn input_group_{i}()->Vec<InputCase>{{[\n"+"\n".join(g)+"\n]}\n" for i,g in enumerate(groups))
    group_match="\n".join(f"            {i}u64=>input_group_{i}()," for i in range(len(groups)))
    (kernel/"kernel.blood").write_text((HERE/"kernel.blood.in").read_text().replace("@@PARSER@@",namespace).replace("@@GROUPS@@",group_src)
                                      .replace("@@GROUP_COUNT@@",str(len(groups))).replace("@@GROUP_MATCH@@",group_match).replace("@@STARTS@@",starts).replace("@@EXTENDED@@",extended))
    native=work/"examples/peg-broader-bench-native"
    package(native,"wood.examples.peg_broader_bench_native",deps='Dep{name:"wood.examples.peg_broader_bench_kernel",caps:[]}',caps=".Clock,.Stdio")
    (native/"main.blood").write_text((HERE/"native.blood.in").read_text().replace("@@TOTALS@@",",".join(f"{n}u64" for n in totals)).replace("@@MODES@@",",".join(f"{i}u32" for i in range(len(counts)))))
    target=work/"target";target.mkdir()
    build=[args.blood,"--frozen","build"];generator=target/"gen"
    print(f"[{suite}] Building exact generator…",flush=True)
    _,gen_build=run(build+[f"wood.examples.peg_{suite.replace('-','_')}_probe.main","--release","-o",generator],work,env)
    generation=[]
    for i in range(9):
        data,ns=run([generator],work,env,grammar.read_bytes()+b"\0"+(grammar.parent/"bindings.json").read_bytes())
        assert data==source.read_bytes(),f"{suite}: regenerated source mismatch"
        if i>=2:generation.append(ns)
    native_bin=target/"native-bench";wasm_bin=target/"bench.wasm"
    print(f"[{suite}] Building native benchmark…",flush=True)
    _,native_build=run(build+["wood.examples.peg_broader_bench_native.main","--release","-o",native_bin],work,env)
    print(f"[{suite}] Building freestanding WASM benchmark…",flush=True)
    _,wasm_build=run(build+["wood.examples.peg_broader_bench_kernel.bench_run","--release","--emit","cdylib","--target","wasm32-unknown-unknown","-o",wasm_bin],work,env)
    result={
        **common,"suite":suite,"corpus_counts":counts,"checksum_per_round":totals,
        "scope":"exact normalized Wode rule-family capture; same structural checksum; rejected JS exceptions vs Blood None; reduced dependencies for logic/boundary; no full MiniQuery parity",
        "origin":json.loads((grammar.parent/"origin.json").read_text()),"bindings_sha256":sha(grammar.parent/"bindings.json"),
        "group_names":list(NAMES[:len(counts)]),"input_units":{"min":min(len(c["units"]) for c in cases),"max":max(len(c["units"]) for c in cases)},
        "group_length_ranges":[[min(len(c["units"]) for c in g),max(len(c["units"]) for c in g)] for g in selected],
        "generated_source_sha256":sha(source),"corpus_sha256":sha(corpus),"grammar_sha256":sha(grammar),"oracle_source_sha256":sha(oracle),
        "expected_source_sha256":sha(source.parent/"expected.blood"),"oracle_test_source_sha256":sha(source.parent/"oracle.blood"),
        "build_wall_ns":{"generator_release":gen_build,"native_release":native_build,"wasm_release":wasm_build},
        "blood_generation_process_wall_ns":generation,
        "artifacts":{"generated_blood_bytes":source.stat().st_size,"generated_blood_gzip_bytes":len(gzip.compress(source.read_bytes(),mtime=0)),
                     "native_executable_bytes":native_bin.stat().st_size,"native_sha256":sha(native_bin),
                     "wasm_module_bytes":wasm_bin.stat().st_size,"wasm_module_gzip_bytes":len(gzip.compress(wasm_bin.read_bytes(),mtime=0)),
                     "wasm_sha256":sha(wasm_bin)},
        "passes":[]
    }
    return {"suite":suite,"work":work,"native":native_bin,"wasm":wasm_bin,"corpus":corpus,"grammar":grammar,"result":result}


def measure(state,args,env,order):
    result=state["result"]
    pass_={"measured_at_utc":datetime.now(timezone.utc).isoformat(),"order":order}
    assert sha(state["wasm"])==result["artifacts"]["wasm_sha256"] and sha(state["native"])==result["artifacts"]["native_sha256"]
    for target in order:
        print(f"[{state['suite']}] Measuring {target}…",flush=True)
        if target=="native":
            raw,peak=measured_process([state["native"]],state["work"],env)
            samples=[json.loads(line) for line in raw.decode().splitlines()]
            pass_["native"]={"exact_capture_and_resource_preflight":True,"samples":samples,
                             "summary":summary(samples,result["corpus_counts"]),"peak_rss_kib_sampled":peak}
        else:
            host,mode=target.split("/")
            executable=args.node if host=="node" else args.bun
            raw,peak=measured_process([executable,HERE/"host.cjs",mode,state["corpus"],state["grammar"],state["wasm"]],state["work"],env)
            m=json.loads(raw)
            assert m["exact_capture_preflight"] and m["checksum_per_round"]==result["checksum_per_round"]
            if host=="bun":assert m["runtime"].get("bun")
            m["summary"]=summary(m["samples"],result["corpus_counts"]);m["peak_rss_kib_sampled"]=peak
            pass_.setdefault(host,{})[mode]=m
    result["passes"].append(pass_)
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/f"{state['suite']}-linux-x86_64.json").write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--scratch",required=True,type=Path);p.add_argument("--output",required=True,type=Path)
    p.add_argument("--blood",default=os.environ.get("BLOOD_BIN","blood"));p.add_argument("--node",default="node")
    p.add_argument("--bun",help="official installed executable; optional independently measured Bun")
    p.add_argument("--suite",choices=[*SUITES,"all"],default="all")
    p.add_argument("--pause-file",type=Path,help="wait after builds for an external quiet timing window")
    args=p.parse_args();args.scratch.mkdir(parents=True,exist_ok=True)
    env=os.environ.copy();env.update({"BLOOD_TOOLCHAIN":"local","BLOOD_NO_VERDICT_CACHE":"1","BLOOD_JOBS":env.get("BLOOD_JOBS","2")})
    version=run([args.blood,"--version"],ROOT,env)[0].decode().strip();assert version.startswith("blood 0.0.30 "),version
    compiler={}
    for tool in ["clang","wasm-ld"]:
        try:compiler[tool]=run([tool,"--version"],ROOT,env)[0].decode().splitlines()[0]
        except (OSError,RuntimeError):compiler[tool]=None
    common={"baseline_main_commit":BASELINE,"host":host_info(),"blood":version,"compiler":compiler,"blood_jobs":env["BLOOD_JOBS"],
            "recognizer_generator_sha256":sha(ROOT/"pkg/peg/generate.blood"),"capture_generator_sha256":sha(ROOT/"pkg/peg/capture.blood"),
            "class_generator_sha256":sha(ROOT/"pkg/peg/generate_class.blood"),"delimited_generator_sha256":sha(ROOT/"pkg/peg/generate_delimited.blood"),
            "checker_sha256":sha(ROOT/"pkg/peg/check.blood"),"kernel_template_sha256":sha(HERE/"kernel.blood.in"),
            "native_template_sha256":sha(HERE/"native.blood.in"),"host_script_sha256":sha(HERE/"host.cjs"),
            "build_flags":{"native":["--frozen","--release"],"wasm":["--frozen","--release","--emit","cdylib","--target","wasm32-unknown-unknown"]},
            "samples_per_group":7,"warmup_batches":2,"calibration_consecutive_probes":2,"calibration_target_ns":100000000,
            "bun_requested":bool(args.bun)}
    states=[prepare(s,args,env,common) for s in SUITES if args.suite in ("all",s)]
    print("ALL_BUILDS_READY",flush=True)
    if args.pause_file:
        import time
        while not args.pause_file.exists():time.sleep(1)
    order=["native","node/js","node/wasm"]+(["bun/js","bun/wasm"] if args.bun else [])
    for state in states:measure(state,args,env,order)
    # Counterbalance corpus and engine order using the same binaries.
    for state in reversed(states):measure(state,args,env,list(reversed(order)))
    for state in states:print(f"[{state['suite']}] receipt and retained artifacts: {args.output}; {state['work']}")

if __name__=="__main__":
    main()
