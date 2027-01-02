#!/usr/bin/env python3
"""Time exact Native A/B only after explicit exclusive quiet release."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import subprocess
from check_native_ab import sha,verify_samples,ORDER,COUNTS

def snapshot():
    return dict(utc=datetime.now(timezone.utc).isoformat(),
                loadavg=Path("/proc/loadavg").read_text().strip())
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--work",type=Path,required=True)
    p.add_argument("--release-file",type=Path,required=True)
    a=p.parse_args();work=a.work.resolve();release=a.release_file.resolve()
    assert release.is_file(),"explicit quiet release required"
    manifest=work/"native-ab-manifest.json";preflight=work/"verified-native-ab-preflight.json"
    m=json.loads(manifest.read_text());ready=json.loads(preflight.read_text())
    assert ready["source_manifest_sha256"]==sha(manifest)
    assert ready["exact_capture_and_resource_preflight"] and ready["timed_samples"]==0
    assert ready["native_release_both_rebuilt"] and tuple(m["cases"])==COUNTS
    assert ready["checksum_per_round"]==m["checksums"]
    for v,expected in m["sources"].items():
        assert all(sha(work/v/name)==digest for name,digest in expected.items())
        assert sha(work/v/"target/native-bench")==ready["variants"][v]["artifact_sha256"]
        assert all(ready["variants"][v][n]==0 for n in ("check","build","preflight"))
    out=work/"timing";assert not out.exists();out.mkdir()
    metadata=dict(source_manifest_sha256=sha(manifest),preflight_sha256=sha(preflight),
                  artifacts={v:ready["variants"][v]["artifact_sha256"] for v in ("baseline","packed")},
                  scope="Main45 native capture benchmark only",runs=[])
    def persist():
        (out/"host.json").write_text(json.dumps(metadata,indent=2,sort_keys=True)+"\n")
    for i,order in enumerate(ORDER):
        label=("forward","reverse")[i]
        for variant in order:
            assert release.is_file()
            exe=work/variant/"target/native-bench"
            assert sha(exe)==ready["variants"][variant]["artifact_sha256"]
            record=dict(pass_order=label,variant=variant,start=snapshot())
            raw=out/f"{label}-{variant}.jsonl";err=out/f"{label}-{variant}.stderr"
            with raw.open("wb") as stdout,err.open("wb") as stderr:
                run=subprocess.run([exe],cwd=work/variant,stdout=stdout,stderr=stderr)
            record.update(end=snapshot(),exit=run.returncode,raw_sha256=sha(raw))
            metadata["runs"].append(record);persist()
            assert run.returncode==0
            verify_samples(raw,m["cases"])
            print(json.dumps(record),flush=True)
if __name__=="__main__":main()
