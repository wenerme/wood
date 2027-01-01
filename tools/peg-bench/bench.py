#!/usr/bin/env python3
"""Reproducible recognition-only PEG baseline, not full parser equivalence."""
import argparse
import gzip
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import shutil
import statistics
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
CORPUS = HERE / "corpus.json"
GRAMMAR = ROOT / "tools/peg-generator/action-free.peggy"
GENERATED = ROOT / "examples/peg-generated/generated.blood"
COUNTS = {0: 434, 1: 30}


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(cmd, cwd, env, data=None):
    before = time.perf_counter_ns()
    result = subprocess.run([str(x) for x in cmd], cwd=cwd, env=env,
                            input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if result.returncode:
        raise RuntimeError(f"{cmd}: {result.stderr.decode(errors='replace')}\n{result.stdout.decode(errors='replace')}")
    return result.stdout, time.perf_counter_ns()-before


def measured_process(cmd, cwd, env):
    """Peak process RSS sampled at 10ms intervals; approximate, no child attribution."""
    proc = subprocess.Popen([str(x) for x in cmd], cwd=cwd, env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    rss = []
    while True:
        try:
            for line in Path(f"/proc/{proc.pid}/status").read_text().splitlines():
                if line.startswith(("VmRSS:", "VmHWM:")):
                    rss.append(int(line.split()[1]))
        except (OSError, ValueError, IndexError):
            pass
        try:
            out, err = proc.communicate(timeout=0.010)
            break
        except subprocess.TimeoutExpired:
            continue
    if proc.returncode:
        raise RuntimeError(f"{cmd}: {err.decode(errors='replace')}")
    return out, max(rss) if rss else None


def summary(samples, counts=None):
    result = {}
    for mode, count in (COUNTS if counts is None else counts).items():
        selected = [s for s in samples if s["mode"] == mode]
        assert len(selected) == 7
        values = sorted(s["elapsed_ns"]/(s["rounds"]*count) for s in selected)
        result["mixed" if mode == 0 else "accepted_only"] = {
            "cases_per_round": count, "samples": len(values), "ns_per_input_p50": statistics.median(values),
            "ns_per_input_p95_nearest_rank": values[math.ceil(.95*len(values))-1],
            "ns_per_input_min": values[0], "ns_per_input_max": values[-1],
            "inputs_per_second_at_p50": 1e9/statistics.median(values),
            "rounds": selected[0]["rounds"],
        }
    return result


def package(dir, name, deps="", caps="", ffi=""):
    dir.mkdir(parents=True, exist_ok=True)
    (dir/"package.blood").write_text(f"Package {{\n name:\"{name}\"\n version:\"0.1.0\"\n src:\".\"\n caps:[{caps}]\n test_caps:[]\n deps:[{deps}]\n{ffi}\n}}\n")


def host_info():
    info = {"platform": platform.platform(), "machine": platform.machine(), "logical_cpus_reported": os.cpu_count()}
    try:
        info["cpu_model"] = next(line.split(":",1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines() if line.startswith("model name"))
    except (OSError, StopIteration):
        pass
    try:
        info["affinity_cpus_reported"] = len(os.sched_getaffinity(0))
    except (AttributeError, OSError):
        pass
    try:
        info["mem_total_kib"] = int(next(line for line in Path("/proc/meminfo").read_text().splitlines() if line.startswith("MemTotal:")).split()[1])
    except (OSError, StopIteration):
        pass
    return info


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scratch", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--blood", default=os.environ.get("BLOOD_BIN","blood"))
    parser.add_argument("--node", default="node")
    parser.add_argument("--bun", help="optional independently measured Bun executable")
    args=parser.parse_args()
    args.scratch.mkdir(parents=True,exist_ok=True)
    work=Path(tempfile.mkdtemp(prefix="wood-peg-bench.",dir=args.scratch)).resolve()
    env=os.environ.copy()
    env.update({"BLOOD_TOOLCHAIN":"local","BLOOD_NO_VERDICT_CACHE":"1","BLOOD_JOBS":env.get("BLOOD_JOBS","2")})
    version=run([args.blood,"--version"],ROOT,env)[0].decode().strip()
    assert version.startswith("blood 0.0.30 "),version
    compiler={}
    for tool in ["clang","wasm-ld"]:
        try: compiler[tool]=run([tool,"--version"],ROOT,env)[0].decode().splitlines()[0]
        except (OSError,RuntimeError): compiler[tool]=None
    expected=json.loads(CORPUS.read_text())
    verified=json.loads(run([args.node,ROOT/"tools/peg-generator/oracle.cjs","--corpus"],ROOT,env)[0])
    assert expected==verified,"official Peggy corpus drift; review fixture revision"
    assert len(expected["cases"])==434 and sum(c["ok"] for c in expected["cases"])==30
    (work/"workspace.blood").write_text('Workspace { members:["pkg/**","examples/*"], toolchain:"0.0.30" }\n')
    shutil.copytree(ROOT/"pkg/peg",work/"pkg/peg")
    shutil.copytree(ROOT/"examples/peg-generator-probe",work/"examples/peg-generator-probe")
    generated=work/"examples/peg-generated"
    package(generated,"wood.examples.peg_generated")
    shutil.copyfile(GENERATED,generated/"generated.blood")
    kernel=work/"examples/peg-bench-kernel"
    package(kernel,"wood.examples.peg_bench_kernel",
            deps='Dep{name:"wood.examples.peg_generated",caps:[]}', ffi=' ffi:Ffi{symbols:["wood_peg_bench_run"]}')
    cases="\n".join("        BenchCase{units:["+ ",".join(f"{n}u16" for n in c["units"])+
                    f"],accepted:{str(c['ok']).lower()},start:{c['start']}u8}}," for c in expected["cases"])
    (kernel/"kernel.blood").write_text((HERE/"kernel.blood.in").read_text().replace("@@CORPUS@@",cases))
    native=work/"examples/peg-bench-native"
    package(native,"wood.examples.peg_bench_native",deps='Dep{name:"wood.examples.peg_bench_kernel",caps:[]}',caps=".Clock,.Stdio")
    shutil.copyfile(HERE/"native.blood",native/"main.blood")
    target=work/"target"
    target.mkdir()
    build=[args.blood,"--frozen","build"]
    generator=target/"peg-gen"
    print("Building Blood generator…",flush=True)
    _,gen_build=run(build+["wood.examples.peg_generator_probe.main","--release","-o",generator],work,env)
    print("Verifying and timing byte-identical generated source…",flush=True)
    generation=[]
    for i in range(9):
        data,ns=run([generator],work,env,GRAMMAR.read_bytes())
        assert data==GENERATED.read_bytes(),"generated source drift"
        if i>=2:generation.append(ns)
    # Measure these builds independently; shared package/compiler cache is intentional,
    # not a cold-cache claim. All runtime repetitions happen inside one process.
    native_bin=target/"native-bench"
    wasm_bin=target/"bench.wasm"
    print("Building native benchmark…",flush=True)
    _,native_build=run(build+["wood.examples.peg_bench_native.main","--release","-o",native_bin],work,env)
    print("Building freestanding WASM benchmark…",flush=True)
    _,wasm_build=run(build+["wood.examples.peg_bench_kernel.bench_run","--release","--emit","cdylib","--target","wasm32-unknown-unknown","-o",wasm_bin],work,env)
    print("Measuring native runtime…",flush=True)
    out,native_rss=measured_process([native_bin],work,env)
    samples=[json.loads(line) for line in out.decode().splitlines()]
    result={
        "scope":"recognition-only action-free subset; Peggy returns values/throws SyntaxError; Blood native/WASM bounded bool recognition",
        "measured_at_utc":datetime.now(timezone.utc).isoformat(),"host":host_info(),"blood":version,"compiler":compiler,"blood_jobs":env["BLOOD_JOBS"],
        "corpus_sha256":sha(CORPUS),"grammar_sha256":sha(GRAMMAR),"generated_source_sha256":sha(GENERATED),
        "generator_source_sha256":sha(ROOT/"pkg/peg/generate.blood"),
        "checker_source_sha256":sha(ROOT/"pkg/peg/check.blood"),
        "oracle_source_sha256":sha(ROOT/"tools/peg-generator/oracle.cjs"),
        "kernel_template_sha256":sha(HERE/"kernel.blood.in"),
        "native_template_sha256":sha(HERE/"native.blood"),
        "host_script_sha256":sha(HERE/"host.cjs"),
        "corpus_count":434,"accepted_count":30,"rejected_count":404,"samples":7,
        "warmup_batches":2,"calibration_target_ns":150000000,
        "build_flags":{"native":["--frozen","--release"],"wasm":["--frozen","--release","--emit","cdylib","--target","wasm32-unknown-unknown"]},
        "build_wall_ns":{"blood_generator_release":gen_build,"blood_native_release":native_build,"blood_wasm_release":wasm_build},
        "blood_generation_process_wall_ns":generation,
        "artifacts":{"blood_generated_source_bytes":GENERATED.stat().st_size,
                     "blood_generated_source_gzip_bytes":len(gzip.compress(GENERATED.read_bytes(),mtime=0)),
                     "native_benchmark_executable_bytes":native_bin.stat().st_size,
                     "wasm_benchmark_module_bytes":wasm_bin.stat().st_size,
                     "wasm_benchmark_module_gzip_bytes":len(gzip.compress(wasm_bin.read_bytes(),mtime=0))},
        "native":{"samples":samples,"summary":summary(samples),"peak_rss_kib_sampled":native_rss}
    }
    for engine, executable in [("node",args.node),("bun",args.bun)]:
        if not executable:
            result[engine]={"status":"not run"}
            continue
        result[engine]={}
        for mode in ["js","wasm"]:
            print(f"Measuring {engine}/{mode} runtime…",flush=True)
            out,peak=measured_process([executable,HERE/"host.cjs",mode,CORPUS,GRAMMAR,wasm_bin],work,env)
            measured=json.loads(out)
            measured["summary"]=summary(measured["samples"])
            measured["peak_rss_kib_sampled"]=peak
            result[engine][mode]=measured
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,indent=2,sort_keys=True)+"\n")
    print(f"Benchmark report: {args.output}; isolated build: {work}")


if __name__=="__main__":
    main()
