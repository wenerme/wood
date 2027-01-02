#!/usr/bin/env python3
import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path
import tarfile
import tempfile
import unittest

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("assets", Path(__file__).with_name("build-assets.py"))
assets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)
SHA = "a" * 40
RUN = "1234"
BLOOD = "blood 0.0.30 (#fixture, store vintage #fixture)"


class BuildAssets(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name) / "checkout"
        self.root.mkdir()
        (self.root / "workspace.blood").write_text('Workspace { toolchain: "0.0.30" }\n')
        (self.root / "LICENSE").write_text("fixture license")
        (self.root / "target").mkdir()
        for name in ("woody", "woctl"):
            p = self.root / "target" / name
            p.write_bytes(b"synthetic-executable")
            p.chmod(0o755)
        (self.root / "target/woctl-browser.wasm").write_bytes(b"\x00asm\x01\x00\x00\x00")
        (self.root / "target/secret-not-an-asset").write_bytes(b"must not be included")
        browser = self.root / "examples/woctl-browser"
        browser.mkdir(parents=True)
        for name in assets.BROWSER_FILES:
            (browser / name).write_bytes(b"synthetic-host")
        self.downloads = Path(self.tmp.name) / "downloaded"
        self.out = Path(self.tmp.name) / "release"

    def tearDown(self):
        self.tmp.cleanup()

    def build_all(self):
        for p in assets.PLATFORMS:
            assets.package(self.root, self.downloads / p, SHA, RUN, p, BLOOD)

    def test_exact_assets_executable_mode_and_manifest(self):
        self.build_all()
        assets.collect(self.downloads, self.out, SHA, RUN)
        self.assertEqual(len(list(self.out.glob("*.tar.gz"))), 3)
        self.assertEqual(len((self.out / "SHA256SUMS").read_text().splitlines()), 3)
        for p in assets.PLATFORMS:
            archive = self.out / assets.archive_name(SHA, p)
            with tarfile.open(archive, "r:gz") as tf:
                meta = json.load(tf.extractfile("BUILD.json"))
                self.assertEqual(meta["commit"], SHA)
                self.assertNotIn("secret-not-an-asset", tf.getnames())
                if p != "browser-wasm32":
                    self.assertEqual(tf.getmember("woody").mode, 0o755)

    def test_missing_and_wrong_checksum_rejected(self):
        self.build_all()
        name = assets.archive_name(SHA, "linux-x86_64")
        path = self.downloads / "linux-x86_64" / (name + ".sha256")
        path.write_text("bad")
        with self.assertRaises(ValueError):
            assets.collect(self.downloads, self.out, SHA, RUN)
        path.unlink()
        with self.assertRaises(ValueError):
            assets.collect(self.downloads, self.out, SHA, RUN)

    def test_wrong_run_and_duplicate_artifact_rejected(self):
        self.build_all()
        with self.assertRaises(ValueError):
            assets.collect(self.downloads, self.out, SHA, "1235")
        assets.package(self.root, self.downloads / "duplicate", SHA, RUN, "macos-arm64", BLOOD)
        with self.assertRaises(ValueError):
            assets.collect(self.downloads, self.out, SHA, RUN)

    def test_determinism_and_missing_binary(self):
        x = assets.package(self.root, self.downloads / "one", SHA, RUN, "linux-x86_64", BLOOD)
        y = assets.package(self.root, self.downloads / "two", SHA, RUN, "linux-x86_64", BLOOD)
        self.assertEqual(x.read_bytes(), y.read_bytes())
        (self.root / "target/woctl").unlink()
        with self.assertRaises(ValueError):
            assets.package(self.root, self.downloads / "three", SHA, RUN, "linux-x86_64", BLOOD)


class PublishDevelop(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.state = self.root / "state.json"
        self.state.write_text('{"tag":null,"release":null,"calls":[]}')
        self.bin = self.root / "bin"
        self.bin.mkdir()
        mock = self.bin / "gh"
        mock.write_text("#!" + sys.executable + "\n" + """
import hashlib, json, os, pathlib, sys
p=pathlib.Path(os.environ["MOCK_STATE"])
s=json.loads(p.read_text())
a=sys.argv[1:]
s["calls"].append(a)
p.write_text(json.dumps(s))
if a[:2]==["release","view"]:
    if s["release"] is None:
        sys.exit(1)
    print(json.dumps(s["release"]))
elif a[:2]==["release","create"]:
    assert s["tag"]==os.environ["GITHUB_SHA"]
    assert "--verify-tag" in a and "--prerelease" in a and "--latest=false" in a
    names=[pathlib.Path(x).name for x in a[3:7]]
    assert len(names)==4
    uploaded=[]
    for x in a[3:7]:
        data=pathlib.Path(x).read_bytes()
        uploaded.append({"name":pathlib.Path(x).name,"state":"uploaded","size":len(data),
                         "digest":"sha256:"+hashlib.sha256(data).hexdigest()})
    fault=s.get("post_create_fault")
    if fault=="digest": uploaded[0]["digest"]="sha256:"+"0"*64
    elif fault=="size": uploaded[0]["size"]+=1
    elif fault=="state": uploaded[0]["state"]="starter"
    s["release"]={"tagName":a[2],"isDraft":False,"isPrerelease":True,
                  "assets":uploaded}
    p.write_text(json.dumps(s))
elif a[:3]==["api","--method","POST"]:
    assert "ref=refs/tags/develop-"+os.environ["GITHUB_SHA"] in a
    assert "sha="+os.environ["GITHUB_SHA"] in a
    assert s["tag"] is None
    s["tag"]=os.environ["GITHUB_SHA"]
    p.write_text(json.dumps(s))
elif a[0]=="api" and "/releases/tags/" in a[1]:
    if s["release"] is None:
        sys.exit(1)
    r=s["release"]
    print(json.dumps({"tag_name":r["tagName"],"draft":r["isDraft"],
                      "prerelease":r["isPrerelease"],"assets":r["assets"]}))
elif a[0]=="api":
    if s["tag"] is None:
        print("gh: Not Found (HTTP 404)",file=sys.stderr)
        sys.exit(1)
    print(s["tag"])
else:
    sys.exit(3)
""")
        mock.chmod(0o755)
        self.out = self.root / "assets"
        self.out.mkdir()
        for name in [assets.archive_name(SHA, p) for p in assets.PLATFORMS] + ["SHA256SUMS"]:
            (self.out / name).write_text("fixture")
        self.env = dict(os.environ, PATH=str(self.bin) + os.pathsep + os.environ["PATH"],
                        MOCK_STATE=str(self.state), GITHUB_SHA=SHA,
                        GITHUB_REPOSITORY="fixture/wood", GITHUB_EVENT_NAME="push",
                        GITHUB_REF="refs/heads/main", GITHUB_SERVER_URL="https://github.com",
                        GITHUB_RUN_ID=RUN, RUNNER_TEMP=str(self.root))
        # The mocked executable is intentionally never given a credential.
        self.env.pop("GH_TOKEN", None)
        self.env.pop("GITHUB_TOKEN", None)

    def tearDown(self):
        self.tmp.cleanup()

    def run_publish(self, **overrides):
        return subprocess.run(["bash", str(Path(__file__).with_name("publish-develop.sh")),
                               str(self.out)], env=self.env | overrides, capture_output=True)

    def test_main_creates_immutable_prerelease_and_rerun_does_not_overwrite(self):
        self.assertEqual(self.run_publish().returncode, 0)
        state = json.loads(self.state.read_text())
        self.assertTrue(state["release"]["isPrerelease"])
        self.assertEqual(state["tag"], SHA)
        self.assertEqual(self.run_publish().returncode, 0)
        state = json.loads(self.state.read_text())
        self.assertEqual(sum(c[:2] == ["release", "create"] for c in state["calls"]), 1)

    def test_new_asset_readback_rejects_mismatched_digest_size_or_state(self):
        for fault in ("digest", "size", "state"):
            with self.subTest(fault=fault):
                self.state.write_text(json.dumps({"tag": None, "release": None,
                                                  "calls": [], "post_create_fault": fault}))
                out=self.run_publish()
                self.assertNotEqual(out.returncode, 0)
                state=json.loads(self.state.read_text())
                self.assertEqual(sum(c[:2] == ["release", "create"] for c in state["calls"]), 1)
                self.assertFalse(any(c[:2] in (["release","delete"],["release","upload"],["release","edit"])
                                     for c in state["calls"]))

    def test_rerun_does_not_replace_assets_when_new_build_differs(self):
        self.assertEqual(self.run_publish().returncode, 0)
        state=json.loads(self.state.read_text())
        original=state["release"]["assets"]
        (self.out / assets.archive_name(SHA, "linux-x86_64")).write_text("different rebuild")
        self.assertEqual(self.run_publish().returncode, 0)
        state=json.loads(self.state.read_text())
        self.assertEqual(state["release"]["assets"], original)
        self.assertEqual(sum(c[:2] == ["release", "create"] for c in state["calls"]), 1)

    def test_rerun_missing_upload_digest_or_failed_draft_refuses(self):
        self.assertEqual(self.run_publish().returncode, 0)
        original=self.state.read_text()
        for fault in ("digest", "draft"):
            with self.subTest(fault=fault):
                state=json.loads(original)
                if fault=="digest":
                    state["release"]["assets"][0]["digest"]=None
                else:
                    state["release"]["isDraft"]=True
                self.state.write_text(json.dumps(state))
                self.assertNotEqual(self.run_publish().returncode, 0)
                state=json.loads(self.state.read_text())
                self.assertEqual(sum(c[:2] == ["release", "create"] for c in state["calls"]), 1)

    def test_pr_and_wrong_existing_tag_fail_closed(self):
        self.assertNotEqual(self.run_publish(GITHUB_EVENT_NAME="pull_request").returncode, 0)
        self.assertEqual(json.loads(self.state.read_text())["calls"], [])
        self.state.write_text(json.dumps({"tag": "b" * 40, "release": None, "calls": []}))
        self.assertNotEqual(self.run_publish().returncode, 0)
        self.assertFalse(any(c[:2] == ["release", "create"] for c in json.loads(self.state.read_text())["calls"]))


if __name__ == "__main__":
    unittest.main()
