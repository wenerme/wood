#!/usr/bin/env python3
"""Exercise the POSIX registry interpreter via fake compiler/host commands.

Optional --compare-legacy reads an old scripts/wood (before migration) and
runs its actual WASM commands against the same fakes. Never executes a
compiler or host. Ordinary CI derives expected traces from current
registry rows and tests rejection/failure behavior independently.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
MOCK = r'''#!/usr/bin/env python3
import json, os, pathlib, sys
kind=pathlib.Path(sys.argv[0]).name
args=sys.argv[1:]
if args==["--version"]:
    print("blood "+os.environ["MOCK_BLOOD_VERSION"]+" mock" if kind=="blood" else "wasmtime "+os.environ["MOCK_WASM_VERSION"])
    raise SystemExit(0)
with open(os.environ["MOCK_TRACE"],"a",encoding="utf8") as f:
    f.write(json.dumps([kind,*args],separators=(",",":"))+"\n")
if kind=="blood":
    assert args[:2]==["--frozen","build"]
    output=pathlib.Path(args[args.index("-o")+1])
    if output.stem==os.environ.get("MOCK_FAIL_BUILD"):
        raise SystemExit(7)
    if output.stem!=os.environ.get("MOCK_EMPTY_BUILD"):
        output.write_bytes(b"mock")
else:
    assert args[0]=="run"
    output=next(pathlib.Path(a) for a in args if a.endswith(".wasm"))
    assert output.is_file()
    row=next(line.split("|") for line in pathlib.Path("scripts/wasm-targets.txt").read_text().splitlines()
             if line and not line.startswith("#") and line.split("|")[1]==output.stem)
    export=row[4]
    prefix=["run","--invoke",export,str(output)] if export!="-" else ["run",str(output)]
    assert args[:len(prefix)]==prefix
    argument=args[-1] if len(args)==len(prefix)+1 else "-"
    assert len(args) in {len(prefix),len(prefix)+1}
    matches=[expected for arg,expected in (pair.split(":",1) for pair in row[5].split(";")) if arg==argument]
    assert len(matches)==1
    result=matches[0]
    if output.stem==os.environ.get("MOCK_WRONG_OUTPUT"):
        result="wrong"
    print(result)
    if output.stem==os.environ.get("MOCK_FAIL_RUN"):
        raise SystemExit(9)
'''

def rows(path):
    return [line.split("|") for line in path.read_text().splitlines()
            if line and not line.startswith("#")]


def audit_registry_packages(registry, source_root=ROOT):
    """Guard example-level coverage without reimplementing Blood resolution.

    Existing exported examples and *_wasm examples must have a registry
    build. The actual compiler remains authoritative for the entrypoint,
    dependency resolution and ABI. Native-only examples can stay outside.
    """
    packages = {}
    for manifest in sorted((source_root / "examples").glob("*/package.blood")):
        text = manifest.read_text()
        name = re.search(r'^\s*name:\s*"([^"]+)"', text, re.MULTILINE)
        assert name, f"Missing example package name: {manifest}"
        name = name[1]
        assert name not in packages, f"Duplicate example package: {name}"
        ffi = re.search(r'\bffi\s*:\s*Ffi\s*\{[^}]*\bsymbols\s*:\s*\[(.*?)\]', text, re.DOTALL)
        if re.search(r'\bffi\s*:', text):
            assert ffi, f"Inspect changed FFI manifest syntax: {manifest}"
        packages[name] = set(re.findall(r'"([^"]+)"', ffi[1])) if ffi else set()
    assert packages, "No example package manifests found"
    required = {name for name, symbols in packages.items() if symbols or name.endswith("_wasm")}
    represented = set()
    for _, artifact, entrypoint, mode, export, _ in registry:
        package = entrypoint.rsplit(".", 1)[0]
        assert package in packages, f"Registry package missing: {artifact}: {package}"
        represented.add(package)
        if mode == "freestanding":
            assert packages[package], f"No declared FFI symbols: {artifact}"
            if export != "-":
                assert export in packages[package], f"Undeclared Wasmtime export: {artifact}: {export}"
    assert not required - represented, f"Missing example WASM targets: {sorted(required - represented)}"
    return len(packages), len(required)


# Historical baseline for the migration proof. New artifacts can be
# inserted anywhere, but the original rows retain their relative order,
# build metadata and expected outputs unless deliberately re-reviewed.
BASELINE_FIELDS_SHA256 = "4e93ae06d118a4766587f16d3b228684922d97609f5e5c3e8dde44b5ac17e9ad"
BASELINE_TRACE_SHA256 = "2d60b34bfcec16ad31e97dbbfaeddc4ae1886f1199375a7cb372c1a18d54f841"


def historical_baseline(registry, source_root=ROOT):
    ids = [line for line in (source_root / "scripts/wasm-registry-baseline.txt").read_text().splitlines()
           if line and not line.startswith("#")]
    assert len(ids) == len(set(ids)) == 144
    selected = [row for row in registry if row[1] in set(ids)]
    assert [row[1] for row in selected] == ids, "Historical WASM baseline missing or reordered"
    fields = hashlib.sha256(json.dumps([row[1:] for row in selected], separators=(",", ":")).encode()).hexdigest()
    assert fields == BASELINE_FIELDS_SHA256, "Historical WASM build/assertion fields changed"
    return selected


def baseline_trace(trace, selected):
    names = {row[1] for row in selected}
    return [command for command in trace if any(
        arg.startswith("target/") and arg.endswith(".wasm") and Path(arg).stem in names for arg in command)]


def expected_trace(registry, test=True):
    builds, invocations = [], []
    for group, artifact, entrypoint, mode, export, checks in registry:
        out = f"target/{artifact}.wasm"
        flags = (["--emit", "cdylib", "--target", "wasm32-unknown-unknown"]
                 if mode == "freestanding" else ["--target", "wasm32-wasip1"])
        builds.append(["blood", "--frozen", "build", entrypoint, "-o", out, *flags])
        if checks == "-":
            continue
        for pair in checks.split(";"):
            argument, _ = pair.split(":", 1)
            invoke = ["--invoke", export] if export != "-" else []
            arg = [argument] if argument != "-" else []
            invocations.append(["wasmtime", "run", *invoke, out, *arg])
    return builds + (invocations if test else [])


def setup(temp, legacy=None):
    root = temp / ("legacy" if legacy else "current")
    directory = root / "scripts"
    directory.mkdir(parents=True)
    for name in ("wasm-targets.txt", "wasm-registry.sh", "wasmtime.version"):
        shutil.copyfile(ROOT / "scripts" / name, directory / name)
    shutil.copyfile(legacy or ROOT / "scripts/wood", directory / "wood")
    shutil.copyfile(ROOT / "workspace.blood", root / "workspace.blood")
    fake = root / "mock"
    fake.mkdir()
    for name in ("blood", "wasmtime"):
        target = fake / name
        target.write_text(MOCK)
        target.chmod(0o755)
    return root


def run(root, *args, env=None, status=0):
    trace = root / "trace.jsonl"
    trace.unlink(missing_ok=True)
    variables = dict(os.environ)
    variables.update(BLOOD_BIN=str(root / "mock/blood"),
                     WASMTIME_BIN=str(root / "mock/wasmtime"),
                     XDG_CACHE_HOME=str(root / "cache"),
                     MOCK_TRACE=str(trace),
                     MOCK_BLOOD_VERSION=re.search(r'toolchain: "([^"]+)"',
                                                 (root / "workspace.blood").read_text())[1],
                     MOCK_WASM_VERSION=(root / "scripts/wasmtime.version").read_text().strip())
    variables.update(env or {})
    process = subprocess.run(["sh", str(root / "scripts/wood"), *args], cwd=root,
                             env=variables, capture_output=True, text=True, timeout=90)
    assert process.returncode == status, (args, process.returncode, process.stdout, process.stderr)
    commands = [json.loads(line) for line in trace.read_text().splitlines()] if trace.exists() else []
    return commands, process.stdout, process.stderr


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--compare-legacy", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="wood-wasm-registry-") as scratch:
        temp = Path(scratch)
        root = setup(temp)
        manifest = root / "scripts/wasm-targets.txt"
        original = manifest.read_text()
        registry = rows(manifest)
        packages, required = audit_registry_packages(registry)
        print(f"WASM package inventory: {packages} example packages, {required} exported/WASM packages represented")
        # Removing an exported example or the WASI protocol target must
        # not silently narrow the full CI matrix.
        for artifact in ("retry", "protocol"):
            removed = [r for r in registry if r[1] != artifact]
            try:
                audit_registry_packages(removed)
            except AssertionError as error:
                assert "Missing example WASM targets" in str(error)
            else:
                raise AssertionError(f"Removed required target not detected: {artifact}")
        baseline = historical_baseline(registry)
        # Ensure an omitted, reordered or changed historical assertion
        # fails even if the current registry remains structurally valid.
        first, second = baseline[:2]
        missing = [row for row in registry if row[1] != first[1]]
        reordered = [second if row[1] == first[1] else first if row[1] == second[1] else row for row in registry]
        changed = [[*row[:-1], "-:1"] if row[1] == first[1] else row for row in registry]
        for altered in (missing, reordered, changed):
            try:
                historical_baseline(altered)
            except AssertionError:
                pass
            else:
                raise AssertionError("Historical baseline drift not detected")
        all_trace, out, _ = run(root, "wasm-test")
        assert all_trace == expected_trace(registry)
        assert "WASM host checks passed" in out
        builds = sum(c[0] == "blood" for c in all_trace)
        checks = sum(c[0] == "wasmtime" for c in all_trace)
        digest = hashlib.sha256(json.dumps(all_trace, separators=(",", ":")).encode()).hexdigest()
        print(f"WASM registry: {builds} build commands, {checks} host assertions, trace sha256={digest}")
        historical = baseline_trace(all_trace, baseline)
        assert historical == expected_trace(baseline)
        assert sum(c[0] == "blood" for c in historical) == 144
        assert sum(c[0] == "wasmtime" for c in historical) == 145
        assert hashlib.sha256(json.dumps(historical, separators=(",", ":")).encode()).hexdigest() == BASELINE_TRACE_SHA256
        print("Pinned historical 144-build/145-assertion migration trace unchanged")
        if args.compare_legacy:
            legacy = setup(temp, args.compare_legacy)
            legacy_trace, _, _ = run(legacy, "wasm-test")
            assert legacy_trace == historical
            print("Exact legacy command trace matches historical subset (including order, flags, exports and arguments)")

        # Independently exercise exact selectors and host-only compatibility.
        core = [r for r in registry if r[1] == "jsonschema"]
        browser = [r for r in registry if r[0] == "browser"]
        woctl = [r for r in registry if r[1] == "woctl-browser"]
        assert len(core) == len(woctl) == 1 and len(browser) >= 3
        assert run(root, "wasm-test", "--artifact", "jsonschema")[0] == expected_trace(core)
        assert run(root, "wasm", "--group", "browser")[0] == expected_trace(browser, False)
        assert run(root, "wasm-browser")[0] == expected_trace(woctl, False)
        commands, out, _ = run(root, "wasm-plan", "--group", "browser")
        assert not commands and out.splitlines() == ["|".join(r) for r in browser]
        commands, out, _ = run(root, "wasm-test", "--artifact", "woctl-browser", status=2)
        assert commands == expected_trace(woctl, False) and "host-only" in out
        for selection in (("--group", "absent"), ("--artifact", "absent"),
                          ("--unknown", "jsonschema"), ("--artifact",), ("--artifact", "../jsonschema")):
            assert not run(root, "wasm", *selection, status=2)[0]

        # An invalid or duplicate row must be rejected even when unselected.
        for bad in (original + "|".join(registry[0]) + "\n",
                    original + "bad|artifact|unsafe command|wasi|-|-:1\n",
                    original + "bad|artifact|wood.examples.bad.main|freestanding|-|-:1\n",
                    original + "bad|artifact|wood.examples.bad.main|freestanding|bad|-:1;\n",
                    original + "bad|artifact|wood.examples.bad.main|freestanding|bad|-:1;-:2\n",
                    "# no entries\n"):
            manifest.write_text(bad)
            assert not run(root, "wasm", "--artifact", "jsonschema", status=1)[0]
        manifest.write_text(original)

        # Prevent stale successful artifacts and stdout spoofing from hiding
        # failed build/host executions or a mismatched expected result.
        for variable, status in (("MOCK_FAIL_BUILD", 7), ("MOCK_EMPTY_BUILD", 1),
                                 ("MOCK_FAIL_RUN", 9), ("MOCK_WRONG_OUTPUT", 1)):
            commands, _, err = run(root, "wasm-test", "--artifact", "jsonschema",
                                    env={variable: "jsonschema"}, status=status)
            assert commands
            if "BUILD" in variable:
                assert len(commands) == 1 and not (root / "target/jsonschema.wasm").exists()
            else:
                assert len(commands) == 2 and "jsonschema" in err
        print("WASM registry selectors, malformed/duplicate/empty inventory, missing artifact and host failure checks passed")


if __name__ == "__main__":
    main()
