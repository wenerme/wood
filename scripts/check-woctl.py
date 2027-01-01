#!/usr/bin/env python3
"""Black-box native host tests; stdout is observed before stdin EOF."""
import json
import os
from pathlib import Path
import select
import subprocess
import sys
import tempfile

exe = Path(sys.argv[1] if len(sys.argv) > 1 else "target/woctl").resolve()
with tempfile.TemporaryDirectory() as temp:
    config = Path(temp) / "contexts.json"
    config.write_text(json.dumps({
        "current_context": "local",
        "defaults": [],
        "profiles": [
            {"name": "local", "entries": []},
            {"name": "demo", "entries": [{"key": "backend", "value": "local"}]},
            {"name": "remote", "entries": [{"key": "backend", "value": "remote"}]},
        ],
    }))
    env = {"WOCTL_CONFIG": str(config)}

    def run(*args, code=0, extra=None, input_bytes=None):
        result = subprocess.run([exe,*args],env=env | (extra or {}),
                                capture_output=True,input=input_bytes,check=False,timeout=15)
        assert result.returncode == code, (args,result.returncode,result.stderr)
        if code == 0:
            assert not result.stderr, (args,result.stderr)
        return result

    assert b"Usage: woctl" in run("--help").stdout
    assert run("--version").stdout.strip() == b"0.1.0"
    assert json.loads(run("context","list").stdout) == ["local","demo","remote"]
    assert run("context","current").stdout == b"local\n"
    assert run("--context","local","context","current",extra={"WOCTL_CONTEXT":"demo"}).stdout == b"local\n"
    assert run("context","current",extra={"WOCTL_CONTEXT":"demo"}).stdout == b"demo\n"
    assert run("context","use","demo").stdout == b"demo\n"
    assert json.loads(config.read_text())["current_context"] == "demo"
    assert run("context","current").stdout == b"demo\n"
    before=json.loads(config.read_text())
    assert run("context","create","new.US-1").stdout == b"new.US-1\n"
    created=json.loads(config.read_text())
    assert created == {**before,"profiles":before["profiles"]+[{"name":"new.US-1","entries":[]}]}
    assert run("context","current").stdout == b"demo\n"
    assert run("--context","new.US-1","context","current",extra={"WOCTL_CONTEXT":"local"}).stdout == b"new.US-1\n"
    saved=config.read_bytes()
    for args,message in [(('context','create','new.US-1'),b'context already exists'),(('context','remove','demo'),b'cannot remove the current context'),(('context','remove','missing'),b'invalid or unknown context'),(('context','create','../bad'),b'invalid or unknown context')]:
        failure=run(*args,code=2)
        assert not failure.stdout and message in failure.stderr and config.read_bytes()==saved
    assert run("--context","new.US-1","context","remove","new.US-1").stdout == b"new.US-1\n"
    assert json.loads(config.read_text())==before
    assert run("context","current").stdout == b"demo\n"
    assert not run("context","create","unsaved",code=1,extra={"WOCTL_CONFIG":""}).stdout
    settings_before=json.loads(config.read_text())
    assert json.loads(run("--context","local","context","get","backend").stdout)=={"context":"local","key":"backend","present":False}
    assert json.loads(run("--context","local","context","set","backend","").stdout)=={"context":"local","key":"backend","changed":True}
    assert json.loads(run("--context","local","context","get","backend").stdout)=={"context":"local","key":"backend","present":True,"source":"profile","value":""}
    assert json.loads(run("--context","local","context","get","backend",extra={"WOCTL_BACKEND":"remote"}).stdout)=={"context":"local","key":"backend","present":True,"source":"environment","value":"remote"}
    saved=config.read_bytes()
    assert json.loads(run("--context","local","context","set","backend","").stdout)["changed"] is False
    assert config.read_bytes()==saved
    for args in [("context","get","token"),("context","set","token","never-log"),("context","unset","token"),("context","set","remote_url","https://user:never-log@invalid.test"),("context","set","backend","never-log")]:
        failed=run(*args,code=2)
        assert not failed.stdout and b"never-log" not in failed.stderr and config.read_bytes()==saved
    assert json.loads(run("--context","local","context","unset","backend").stdout)["changed"] is True
    assert json.loads(config.read_text())==settings_before
    saved=config.read_bytes()
    assert json.loads(run("--context","local","context","unset","backend").stdout)["changed"] is False
    assert config.read_bytes()==saved
    unsafe=json.loads(saved);unsafe['profiles'][0]['entries'].append({'key':'remote_url','value':'https://user:never-log@invalid.test'})
    config.write_text(json.dumps(unsafe))
    unsafe_bytes=config.read_bytes()
    hidden=run("--context","local","context","get","remote_url",code=2)
    assert not hidden.stdout and b"never-log" not in hidden.stderr and config.read_bytes()==unsafe_bytes
    config.write_bytes(saved)
    assert json.loads(run("service","list").stdout) == ["retry"]
    schema=json.loads(run("service","describe","retry").stdout)
    assert schema["operations"][0]["name"] == "delay"
    assert json.loads(run("service","validate","retry","delay","--input",'{"attempt":3}').stdout)=={"valid":True}
    assert json.loads(run("service","validate","retry","delay","--input","-",input_bytes=b'{"attempt":3}').stdout)=={"valid":True}
    wrong=run("service","validate","retry","delay","--input",'{"attempt":-1}',code=2)
    assert not wrong.stdout and json.loads(wrong.stderr)=={"code":"schema_mismatch","instancePath":"/attempt","schemaPath":"/properties/attempt/minimum","keyword":"minimum"}
    missing=run("service","validate","retry","delay",code=2)
    assert not missing.stdout and json.loads(missing.stderr)=={"code":"schema_mismatch","instancePath":"/attempt","schemaPath":"/required","keyword":"required"}
    unknown=run("service","validate","retry","missing",code=2)
    assert not unknown.stdout and json.loads(unknown.stderr)=={"code":"unknown_operation"}

    assert schema["operations"][0]["readOnly"] is True
    assert "title" not in schema["operations"][0] and "annotations" not in schema["operations"][0]
    assert json.loads(run("service","describe","retry","--method","delay").stdout)==schema
    assert json.loads(run("service","describe","retry","--method","delay","--schema","input").stdout)==schema["operations"][0]["inputSchema"]
    assert json.loads(run("service","describe","retry","--method","delay","--schema","output").stdout)==schema["operations"][0]["outputSchema"]
    missing=run("service","describe","retry","--method","never-echo-this",code=2)
    assert not missing.stdout and missing.stderr==b"unknown operation\n"
    invalid=run("service","describe","retry","--schema","input",code=2)
    assert not invalid.stdout and invalid.stderr==b"invalid service description selection\n"
    assert json.loads(run("service","call","retry","delay","--input",'{"attempt":3}').stdout) == {"delay_ms":2000}
    assert json.loads(run("retry-delay","3").stdout) == {"delay_ms":2000}
    bad=run("retry-delay","bad",code=2)
    assert not bad.stdout and bad.stderr
    unavailable=run("--context","remote","retry-delay","3",code=2)
    assert not unavailable.stdout and b"backend" in unavailable.stderr
    corrupt=config.read_bytes()
    config.write_text("{bad")
    failed=run("context","current",code=1)
    assert not failed.stdout and failed.stderr and config.read_text()=="{bad"
    config.write_bytes(corrupt)
    raw=json.loads(corrupt)
    raw['unknown_extension']={'value':'fixture-not-logged'}
    opaque=json.dumps(raw).encode()
    config.write_bytes(opaque)
    failure=run("context","use","local",code=1)
    assert not failure.stdout and b"fixture-not-logged" not in failure.stderr and config.read_bytes()==opaque
    raw.pop("unknown_extension")
    duplicate=json.dumps(raw)[:-1]+',"current_context":"local"}'
    config.write_text(duplicate)
    failure=run("context","use","local",code=1)
    assert not failure.stdout and config.read_text()==duplicate
    config.write_bytes(corrupt)
    assert run("service","call","retry","delay","--input","-",input_bytes=b'{"attempt":3}').stdout == b'{"delay_ms":2000}\n'
    failure=run("service","call","retry","delay","--input","-",code=2,input_bytes=b"\xff")
    assert not failure.stdout and b"invalid JSON" in failure.stderr
    with subprocess.Popen([exe,"service","call","retry","delay","--input","-"],env=env,stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE) as proc:
        try:
            proc.stdin.write(b'{"attempt":3}')
            proc.stdin.flush()
            assert not select.select([proc.stdout],[],[],0.15)[0], "service invoked before EOF"
            proc.stdin.write(b" ")
            proc.stdin.close()
            assert proc.stdout.read()==b'{"delay_ms":2000}\n'
            assert proc.stderr.read()==b""
            assert proc.wait(timeout=5)==0
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait(timeout=5)

    with subprocess.Popen([exe,"cat"],env=env,stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,stderr=subprocess.PIPE) as proc:
        try:
            sample=b"hello\x00\xff"
            proc.stdin.write(sample)
            proc.stdin.flush()
            # Do not close stdin: verify output from the real process while
            # the producer can still send more. Use select for bounded waits.
            observed=bytearray()
            while len(observed)<len(sample):
                assert select.select([proc.stdout],[],[],5)[0], "no streaming output before EOF"
                chunk=os.read(proc.stdout.fileno(),len(sample)-len(observed))
                assert chunk
                observed.extend(chunk)
            assert bytes(observed)==sample
            proc.stdin.write(b"world")
            proc.stdin.close()
            assert proc.stdout.read()==b"world"
            assert proc.stderr.read()==b""
            assert proc.wait(timeout=5)==0
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait(timeout=5)
print("woctl native CLI, profile persistence, service schema/validation/invocation and pre-EOF binary streaming passed")
