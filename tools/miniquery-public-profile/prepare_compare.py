#!/usr/bin/env python3
"""Render immutable-revision parse-only benchmark. No compile or timing."""
import argparse,json,re,subprocess,tarfile
from pathlib import Path
from io import BytesIO
from corpus import load
from prepare import make_main,sha
HERE=Path(__file__).resolve().parent
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo",type=Path,required=True)
    p.add_argument("--revision",required=True)
    p.add_argument("--out",type=Path,required=True)
    a=p.parse_args()
    repo=a.repo.resolve();out=a.out.resolve()
    assert re.fullmatch(r"[0-9a-f]{40}",a.revision),"full immutable commit required"
    assert not out.exists(),"fresh scratch directory only"
    tree=subprocess.check_output(["git","-C",str(repo),"rev-parse",a.revision+"^{tree}"],text=True).strip()
    data=subprocess.check_output(["git","-C",str(repo),"archive",a.revision])
    out.mkdir(parents=True)
    with tarfile.open(fileobj=BytesIO(data)) as archive:archive.extractall(out,filter="data")
    matrix=load(out)
    pkg=out/"pkg/lang/miniquery"
    (pkg/"public_profile_bridge.blood").write_text((out/"tools/miniquery-public-profile/profile_bridge.blood.in").read_text())
    (pkg/"public_profile_expected.blood").write_text(make_main(matrix))
    for name,namespace,template,caps,deps,ffi in [
      ("miniquery-compare-kernel","wood.examples.miniquery_compare_kernel","compare_kernel.blood.in","[]",'[Dep{name:"wood.lang.miniquery",caps:[]}]','Ffi{symbols:["wood_miniquery_compare_run","wood_miniquery_compare_verify","wood_miniquery_compare_count","wood_miniquery_compare_expected"]}'),
      ("miniquery-compare-native","wood.examples.miniquery_compare_native","compare_native.blood.in","[.Clock,.Stdio,.Env]",'[Dep{name:"wood.examples.miniquery_compare_kernel",caps:[]}]',None)]:
        d=out/"examples"/name;d.mkdir()
        manifest=f'Package {{\n name:"{namespace}"\n version:"0.1.0"\n src:"."\n caps:{caps}\n test_caps:[]\n deps:{deps}\n'
        if ffi:manifest+=f' ffi:{ffi}\n'
        (d/"package.blood").write_text(manifest+"}\n")
        (d/"main.blood").write_text((HERE/template).read_text())
    (out/"compare-matrix.json").write_text(json.dumps(matrix,ensure_ascii=True,separators=(",",":"))+"\n")
    hashes={str(x.relative_to(out)):sha(x) for x in sorted(out.rglob("*.blood"))}
    manifest={"revision":a.revision,"tree":tree,"source_sha256":hashes,
        "matrix_sha256":sha(out/"compare-matrix.json"),"fixture_sha256":matrix["fixture_sha256"],
        "groups":{k:len(v) for k,v in matrix["main"]["groups"].items()},
        "compiler_builds":False,"timed_samples":0}
    (out/"compare-source-manifest.json").write_text(json.dumps(manifest,indent=2,sort_keys=True)+"\n")
    print(json.dumps({"revision":a.revision,"tree":tree,"groups":manifest["groups"],"timed_samples":0}))
if __name__=="__main__":main()
