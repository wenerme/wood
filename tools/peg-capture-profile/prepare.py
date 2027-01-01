#!/usr/bin/env python3
"""Prepare separate native/site profiling workspaces from retained benchmark source."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys

HERE=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--work",required=True,type=Path,help="retained exact capture-bench scratch source")
p.add_argument("--out",required=True,type=Path)
a=p.parse_args()
src=a.work.resolve();dest=a.out.resolve()
gen=src/"examples/peg-capture-generated/generated.blood"
assert hashlib.sha256(gen.read_bytes()).hexdigest()=="5ce2d07d524d040046d7cd8a0212a57014271598318594b71607774996ff8247"
assert not dest.exists(),"choose a new output directory"
for name in ["native","sites"]:
    work=dest/name;work.mkdir(parents=True)
    shutil.copyfile(src/"workspace.blood",work/"workspace.blood")
    for tree in ["pkg","examples"]:shutil.copytree(src/tree,work/tree)
    kernel=work/"examples/peg-capture-bench-kernel/kernel.blood"
    with kernel.open("a") as f:
        f.write((HERE/"profile_kernel.blood.inc").read_text())
        if name=="sites":f.write((HERE/"site_kernel.blood.inc").read_text())
    if name=="sites":
        genfile=work/"examples/peg-capture-generated/generated.blood"
        subprocess.run([sys.executable,HERE/"instrument.py",genfile,genfile],check=True)
    app=work/"examples"/("peg-capture-profile" if name=="native" else "peg-capture-sites")
    app.mkdir()
    ns="wood.examples."+("peg_capture_profile" if name=="native" else "peg_capture_sites")
    caps=".Stdio,.Clock" if name=="native" else ".Stdio"
    (app/"package.blood").write_text(f'Package {{\n name:"{ns}"\n version:"0.1.0"\n src:"."\n caps:[{caps}]\n test_caps:[]\n deps:[Dep{{name:"wood.examples.peg_capture_bench_kernel",caps:[]}}]\n}}\n')
    shutil.copyfile(HERE/("profile_main.blood" if name=="native" else "site_main.blood"),app/"main.blood")
print(dest)
