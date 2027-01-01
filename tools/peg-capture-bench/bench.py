#!/usr/bin/env python3
"""Same-result action-free Peggy capture baseline; reuse recognition benchmark helpers."""
import argparse
from datetime import datetime, timezone
import gzip
import importlib.util
import json
import os
from pathlib import Path
import shutil
import tempfile

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
CORPUS = HERE/"corpus.json"
GRAMMAR = ROOT/"tools/peg-capture/capture.peggy"
GENERATED = ROOT/"examples/peg-capture-generated/generated.blood"
spec = importlib.util.spec_from_file_location("peg_bench_helpers", ROOT/"tools/peg-bench/bench.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
run,sha,package,measured_process,host_info = (base.run,base.sha,base.package,base.measured_process,base.host_info)

def summary(samples):
    return base.summary(samples,{0:132,1:41})


def literal(v):
    k=v["kind"]
    if k=="text":return ".Text{units:["+",".join(f"{n}u16" for n in v["units"])+"]}"
    if k=="list":return ".List{items:["+",".join(literal(item) for item in v["items"])+"]}"
    if k=="null":return ".Null"
    if k=="undefined":return ".Undefined"
    raise ValueError(k)


def checksum(v):
    k=v["kind"]
    if k=="text":return 11+len(v["units"])+sum(v["units"])
    if k=="list":return 17+len(v["items"])+sum(checksum(item) for item in v["items"])
    if k=="null":return 23
    if k=="undefined":return 29
    raise ValueError(k)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scratch",required=True,type=Path)
    parser.add_argument("--output",required=True,type=Path)
    parser.add_argument("--blood",default=os.environ.get("BLOOD_BIN","blood"))
    parser.add_argument("--node",default="node")
    parser.add_argument("--bun",help="optional separate Bun executable")
    args=parser.parse_args()
    args.scratch.mkdir(parents=True,exist_ok=True)
    work=Path(tempfile.mkdtemp(prefix="wood-capture-bench.",dir=args.scratch)).resolve()
    env=os.environ.copy()
    env.update({"BLOOD_TOOLCHAIN":"local","BLOOD_NO_VERDICT_CACHE":"1","BLOOD_JOBS":env.get("BLOOD_JOBS","2")})
    version=run([args.blood,"--version"],ROOT,env)[0].decode().strip()
    assert version.startswith("blood 0.0.30 "),version
    compiler={}
    for tool in ["clang","wasm-ld"]:
        try:compiler[tool]=run([tool,"--version"],ROOT,env)[0].decode().splitlines()[0]
        except (OSError,RuntimeError):compiler[tool]=None
    expected=json.loads(CORPUS.read_text())
    verified=json.loads(run([args.node,ROOT/"tools/peg-capture/oracle.cjs","--corpus"],ROOT,env)[0])
    assert expected==verified,"official Peggy capture corpus drift"
    cases=expected["cases"]
    assert len(cases)==132 and sum(c["accepted"] for c in cases)==41
    accepted=sum(checksum(c["value"]) for c in cases if c["accepted"])
    mixed=accepted+31*sum(not c["accepted"] for c in cases)
    (work/"workspace.blood").write_text('Workspace { members:["pkg/**","examples/*"], toolchain:"0.0.30" }\n')
    shutil.copytree(ROOT/"pkg/peg",work/"pkg/peg")
    shutil.copytree(ROOT/"examples/peg-capture-probe",work/"examples/peg-capture-probe")
    generated=work/"examples/peg-capture-generated"
    package(generated,"wood.examples.peg_capture_generated")
    shutil.copyfile(GENERATED,generated/"generated.blood")
    kernel=work/"examples/peg-capture-bench-kernel"
    package(kernel,"wood.examples.peg_capture_bench_kernel",
            deps='Dep{name:"wood.examples.peg_capture_generated",caps:[]}',
            ffi=' ffi:Ffi{symbols:["wood_peg_capture_bench_run","wood_peg_capture_bench_verify"]}')
    inputs="\n".join("        InputCase{units:["+",".join(f"{n}u16" for n in c["units"])+
                     f"],accepted:{str(c['accepted']).lower()},start:{c['start']}u8}}," for c in cases)
    values="\n".join("        "+(".Some("+literal(c["value"])+")" if c["accepted"] else ".None")+"," for c in cases)
    (kernel/"kernel.blood").write_text((HERE/"kernel.blood.in").read_text().replace("@@CORPUS@@",inputs).replace("@@EXPECTED@@",values))
    native=work/"examples/peg-capture-bench-native"
    package(native,"wood.examples.peg_capture_bench_native",
            deps='Dep{name:"wood.examples.peg_capture_bench_kernel",caps:[]}',caps=".Clock,.Stdio")
    (native/"main.blood").write_text((HERE/"native.blood.in").read_text().replace("@@MIXED@@",str(mixed)).replace("@@ACCEPTED@@",str(accepted)))
    target=work/"target";target.mkdir()
    build=[args.blood,"--frozen","build"]
    generator=target/"capture-gen"
    print("Building capture generator…",flush=True)
    _,gen_build=run(build+["wood.examples.peg_capture_probe.main","--release","-o",generator],work,env)
    generation=[]
    for i in range(9):
        data,ns=run([generator],work,env,GRAMMAR.read_bytes())
        assert data==GENERATED.read_bytes(),"generated capture source drift"
        if i>=2:generation.append(ns)
    native_bin=target/"native-capture-bench";wasm_bin=target/"capture-bench.wasm"
    print("Building native capture benchmark…",flush=True)
    _,native_build=run(build+["wood.examples.peg_capture_bench_native.main","--release","-o",native_bin],work,env)
    print("Building freestanding WASM capture benchmark…",flush=True)
    _,wasm_build=run(build+["wood.examples.peg_capture_bench_kernel.bench_run","--release","--emit","cdylib","--target","wasm32-unknown-unknown","-o",wasm_bin],work,env)
    print("Measuring native capture runtime…",flush=True)
    out,native_rss=measured_process([native_bin],work,env)
    samples=[json.loads(line) for line in out.decode().splitlines()]
    result={
        "scope":"action-free same-result capture subset, exact recursive preflight; parse + value traversal checksum; negative cases still JS SyntaxError vs Blood None",
        "measured_at_utc":datetime.now(timezone.utc).isoformat(),"host":host_info(),"blood":version,"compiler":compiler,"blood_jobs":env["BLOOD_JOBS"],
        "corpus_sha256":sha(CORPUS),"grammar_sha256":sha(GRAMMAR),"generated_source_sha256":sha(GENERATED),
        "capture_generator_source_sha256":sha(ROOT/"pkg/peg/capture.blood"),
        "recognition_generator_source_sha256":sha(ROOT/"pkg/peg/generate.blood"),
        "checker_source_sha256":sha(ROOT/"pkg/peg/check.blood"),
        "oracle_source_sha256":sha(ROOT/"tools/peg-capture/oracle.cjs"),
        "kernel_template_sha256":sha(HERE/"kernel.blood.in"),
        "native_template_sha256":sha(HERE/"native.blood.in"),
        "host_script_sha256":sha(HERE/"host.cjs"),
        "corpus_count":132,"accepted_count":41,"rejected_count":91,"samples":7,
        "warmup_batches":2,"calibration_target_ns":150000000,"checksum_per_round":[mixed,accepted],
        "build_flags":{"native":["--frozen","--release"],"wasm":["--frozen","--release","--emit","cdylib","--target","wasm32-unknown-unknown"]},
        "build_wall_ns":{"blood_generator_release":gen_build,"blood_native_release":native_build,"blood_wasm_release":wasm_build},
        "blood_generation_process_wall_ns":generation,
        "artifacts":{"blood_generated_source_bytes":GENERATED.stat().st_size,
                     "blood_generated_source_gzip_bytes":len(gzip.compress(GENERATED.read_bytes(),mtime=0)),
                     "native_benchmark_executable_bytes":native_bin.stat().st_size,
                     "native_benchmark_sha256":sha(native_bin),
                     "wasm_benchmark_module_bytes":wasm_bin.stat().st_size,
                     "wasm_benchmark_sha256":sha(wasm_bin),
                     "wasm_benchmark_module_gzip_bytes":len(gzip.compress(wasm_bin.read_bytes(),mtime=0))},
        "native":{"samples":samples,"summary":summary(samples),"peak_rss_kib_sampled":native_rss,"exact_capture_preflight":True}
    }
    for engine,executable in [("node",args.node),("bun",args.bun)]:
        if not executable:
            result[engine]={"status":"not run"}
            continue
        result[engine]={}
        for mode in ["js","wasm"]:
            print(f"Measuring {engine}/{mode} capture runtime…",flush=True)
            out,peak=measured_process([executable,HERE/"host.cjs",mode,CORPUS,GRAMMAR,wasm_bin],work,env)
            measured=json.loads(out)
            assert measured["exact_capture_preflight"] and measured["checksum_per_round"]==[mixed,accepted]
            measured["summary"]=summary(measured["samples"])
            measured["peak_rss_kib_sampled"]=peak
            result[engine][mode]=measured
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print(f"Capture benchmark report: {args.output}; isolated build: {work}")


if __name__=="__main__":
    main()
