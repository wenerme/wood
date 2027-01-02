#!/usr/bin/env python3
"""Package only verified build outputs; never archive the checkout or caches."""
import argparse
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import tarfile

NATIVE = {("Linux", "X64"): "linux-x86_64", ("macOS", "ARM64"): "macos-arm64"}
BROWSER_FILES = (
    "index.html", "ui.mjs", "host.mjs", "config-store.mjs",
    "remote-host.mjs", "stream-host.mjs", "stream-gate.mjs",
)
PLATFORMS = (*NATIVE.values(), "browser-wasm32")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_file(p, executable=False):
    if p.is_symlink() or not p.is_file():
        raise ValueError(f"required regular file missing: {p.name}")
    if executable and not (p.stat().st_mode & 0o111):
        raise ValueError(f"required executable missing mode: {p.name}")
    return p.read_bytes()


def archive_name(commit, platform):
    return f"wood-develop-{commit[:12]}-{platform}.tar.gz"


def manifest_files(platform):
    if platform == "browser-wasm32":
        return {"LICENSE": 0o644, "woctl-browser.wasm": 0o644,
                **{name: 0o644 for name in BROWSER_FILES}}
    return {"LICENSE": 0o644, "woody": 0o755, "woctl": 0o755}


def check_identity(commit, run_id):
    if not re.fullmatch(r"[0-9a-f]{40}", commit) or not re.fullmatch(r"[0-9]+", run_id):
        raise ValueError("invalid commit or workflow run id")


def add_member(tf, name, data, mode):
    member = tarfile.TarInfo(name)
    member.size = len(data)
    member.mode = mode
    member.mtime = 0
    member.uid = member.gid = 0
    tf.addfile(member, io.BytesIO(data))


def package(root, out, commit, run_id, platform, blood):
    modes = manifest_files(platform)
    inputs = {}
    for name, mode in modes.items():
        if name == "LICENSE":
            path = root / name
        elif name in {"woody", "woctl", "woctl-browser.wasm"}:
            path = root / "target" / name
        else:
            path = root / "examples/woctl-browser" / name
        inputs[name] = read_file(path, executable=mode == 0o755)
    if platform == "browser-wasm32" and not inputs["woctl-browser.wasm"].startswith(b"\x00asm\x01\x00\x00\x00"):
        raise ValueError("invalid WebAssembly header")
    pin = re.search(r'toolchain:\s*"([^"]+)"', (root / "workspace.blood").read_text())
    if not pin or not blood.startswith(f"blood {pin.group(1)} "):
        raise ValueError("unexpected Blood compiler version")
    metadata = {
        "format": 1, "commit": commit, "run_id": run_id,
        "platform": platform, "blood": blood,
        "files": {name: digest(data) for name, data in sorted(inputs.items())},
    }
    inputs["BUILD.json"] = (json.dumps(metadata, indent=2, sort_keys=True) + "\n").encode()
    modes["BUILD.json"] = 0o644
    out.mkdir(parents=True, exist_ok=True)
    asset = out / archive_name(commit, platform)
    with asset.open("wb") as f:
        with gzip.GzipFile(filename="", fileobj=f, mode="wb", mtime=0) as gz:
            with tarfile.open(fileobj=gz, mode="w", format=tarfile.USTAR_FORMAT) as tf:
                for name, data in sorted(inputs.items()):
                    add_member(tf, name, data, modes[name])
    (out / (asset.name + ".sha256")).write_text(
        f"{digest(asset.read_bytes())}  {asset.name}\n"
    )
    return asset


def verify_archive(asset, platform, commit, run_id):
    expected = manifest_files(platform) | {"BUILD.json": 0o644}
    with tarfile.open(asset, "r:gz") as tf:
        members = tf.getmembers()
        if len(members) != len(expected) or {m.name for m in members} != set(expected):
            raise ValueError(f"unexpected archive members: {asset.name}")
        data = {}
        for member in members:
            if not member.isfile() or member.mode != expected[member.name]:
                raise ValueError(f"invalid file type or mode: {member.name}")
            if member.size > 100 * 1024 * 1024:
                raise ValueError("asset member exceeds size bound")
            data[member.name] = tf.extractfile(member).read()
    meta = json.loads(data.pop("BUILD.json"))
    if (meta.get("format"), meta.get("commit"), meta.get("run_id"), meta.get("platform")) != (1, commit, run_id, platform):
        raise ValueError(f"wrong build identity: {asset.name}")
    if meta.get("files") != {n: digest(d) for n, d in sorted(data.items())}:
        raise ValueError(f"member hash mismatch: {asset.name}")
    if not isinstance(meta.get("blood"), str) or not meta["blood"].startswith("blood "):
        raise ValueError("compiler identity missing")
    if platform == "browser-wasm32" and not data["woctl-browser.wasm"].startswith(b"\x00asm\x01\x00\x00\x00"):
        raise ValueError("invalid WebAssembly header")
    return meta["blood"]


def collect(downloads, out, commit, run_id):
    check_identity(commit, run_id)
    found = {}
    pins = set()
    # Download action extracts each uniquely named platform artifact to its
    # own directory. Never extract tar members directly into the release job.
    for platform in PLATFORMS:
        name = archive_name(commit, platform)
        matches = list(downloads.rglob(name))
        if len(matches) != 1 or matches[0].is_symlink():
            raise ValueError(f"expected exactly one asset: {name}")
        asset = matches[0]
        checksum = asset.with_name(name + ".sha256")
        actual = digest(read_file(asset))
        if read_file(checksum).decode() != f"{actual}  {name}\n":
            raise ValueError(f"archive checksum mismatch: {name}")
        pins.add(verify_archive(asset, platform, commit, run_id).split()[1])
        found[name] = (asset, actual)
    expected_names = set(found)
    if {p.name for p in downloads.rglob("*.tar.gz")} != expected_names:
        raise ValueError("unexpected archive in downloaded artifacts")
    if len(pins) != 1:
        raise ValueError("mismatched compiler versions across platform assets")
    out.mkdir(parents=True, exist_ok=True)
    for name, (asset, checksum) in sorted(found.items()):
        shutil.copyfile(asset, out / name)
    (out / "SHA256SUMS").write_text("".join(
        f"{checksum}  {name}\n" for name, (_, checksum) in sorted(found.items())
    ))


def main():
    cli = argparse.ArgumentParser()
    sub = cli.add_subparsers(dest="command", required=True)
    build = sub.add_parser("build")
    build.add_argument("--root", type=Path, default=Path("."))
    build.add_argument("--os", required=True)
    build.add_argument("--arch", required=True)
    build.add_argument("--blood", required=True)
    verify = sub.add_parser("verify")
    verify.add_argument("--downloads", type=Path, required=True)
    for p in (build, verify):
        p.add_argument("--out", type=Path, required=True)
        p.add_argument("--commit", required=True)
        p.add_argument("--run-id", required=True)
    args = cli.parse_args()
    check_identity(args.commit, args.run_id)
    if args.command == "build":
        platform = NATIVE.get((args.os, args.arch))
        if not platform:
            raise ValueError("unsupported release platform")
        package(args.root, args.out, args.commit, args.run_id, platform, args.blood)
        if platform == "linux-x86_64":
            package(args.root, args.out, args.commit, args.run_id, "browser-wasm32", args.blood)
    else:
        collect(args.downloads, args.out, args.commit, args.run_id)


if __name__ == "__main__":
    main()
