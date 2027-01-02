#!/usr/bin/env python3
"""Explicit dry-run opt-in on actual native CLI, only synthetic localhost."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import tempfile
import threading

exe = Path(sys.argv[1] if len(sys.argv) > 1 else "target/woctl").resolve()
requests = []
support = [True]


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def reply(self, data):
        payload = json.dumps(data, separators=(",", ":")).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        assert self.path == "/service/fixture/schema"
        requests.append(("GET", None))
        self.reply({"tools": {"preview": {
            "inputSchema": {"type": "object", "properties": {"n": {"type": "integer"}, "dryRun": {"const": True}}, "required": ["n", "dryRun"]},
            "outputSchema": {"type": "object"}, "annotations": {"supportsDryRun": support[0]},
        }}})

    def do_POST(self):
        assert self.path == "/service/fixture/call"
        requests.append(("POST", self.rfile.read(int(self.headers["Content-Length"]))))
        self.reply({"fixture": True})


with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server, tempfile.TemporaryDirectory() as directory:
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        url = f"http://127.0.0.1:{server.server_port}"
        path = Path(directory) / "contexts.json"
        path.write_text(json.dumps({"current_context": "local", "defaults": [], "profiles": [
            {"name": "local", "entries": []},
            {"name": "remote", "entries": [{"key": "backend", "value": "remote"}, {"key": "remote_url", "value": url}, {"key": "remote_service", "value": "fixture"}]},
        ]}))
        def run(*args, code=0):
            child = subprocess.run([exe, *args], env={"WOCTL_CONFIG": str(path)}, capture_output=True, timeout=15)
            assert child.returncode == code, (args, child.returncode, child.stderr)
            if code == 0:
                assert not child.stderr
                return child.stdout
            assert not child.stdout
            return child.stderr

        assert run("service", "call", "retry", "delay", "--dry-run", "--input", '{"attempt":3}', code=2) == b"operation does not declare dry-run support\n"
        assert not requests
        args = ("--context", "remote", "service", "call", "fixture", "preview")
        expected = [("GET", None), ("POST", b'{"toolName":"preview","input":{"n":9007199254740993,"dryRun":true}}')]
        for flags in [("--dry-run",), ("--checked", "--dry-run")]:
            requests.clear()
            assert run(*args, *flags, "--input", '{"n":9007199254740993}') == b'{"fixture":true}\n'
            assert requests == expected
            support[0] = False
            requests.clear()
            run(*args, *flags, "--input", '{"n":9007199254740993}', code=1)
            assert requests == expected[:1]
            support[0] = True
        requests.clear()
        assert run(*args, "--dry-run", "--input", '{"n":9007199254740993,"dryRun":true}') == b'{"fixture":true}\n'
        assert requests == expected
        requests.clear()
        for bad in ["null", "[]", '{"dryRun":false}', '{"dryRun":null}', '{"dryRun":"true"}', '{"dryRun":true,"dryRun":true}']:
            assert run(*args, "--dry-run", "--input", bad, code=2) == b"--dry-run requires object input without conflicting dryRun\n"
        assert not requests
        assert run(*args, "--input", '{"dryRun":false}') == b'{"fixture":true}\n'
        assert requests == [("POST", b'{"toolName":"preview","input":{"dryRun":false}}')]
    finally:
        server.shutdown()
        worker.join()
print("woctl dry-run: explicit object opt-in, advertised preflight, checked composition, lossless input, conflicts zero request, ordinary raw operation unchanged")
