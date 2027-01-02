#!/usr/bin/env python3
"""Observe typed retry-delay via the actual native CLI and a synthetic localhost service."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import tempfile
import threading

exe = Path(sys.argv[1] if len(sys.argv) > 1 else "target/woctl").resolve()
attempt = "18446744073709551615"
requests = []
returned = [b'{"delay_ms":9007199254740993}']


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def do_GET(self):
        requests.append((self.command, self.path, None))
        self.send_error(405)

    def do_POST(self):
        payload = self.rfile.read(int(self.headers["Content-Length"]))
        requests.append((self.command, self.path, payload))
        assert self.headers.get("Authorization") is None
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(returned[0])))
        self.end_headers()
        self.wfile.write(returned[0])


with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server, tempfile.TemporaryDirectory() as directory:
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        url = f"http://127.0.0.1:{server.server_port}"
        path = Path(directory) / "contexts.json"
        def profile(name, service):
            return {"name": name, "entries": [
                {"key": "backend", "value": "remote"},
                {"key": "remote_url", "value": url},
                {"key": "remote_service", "value": service},
            ]}
        path.write_text(json.dumps({
            "current_context": "local", "defaults": [],
            "profiles": [{"name": "local", "entries": []}, profile("remote", "retry"), profile("other", "other")],
        }))
        env = {"WOCTL_CONFIG": str(path)}
        def run(*args, code=0):
            child = subprocess.run([exe, *args], env=env, capture_output=True, timeout=15)
            assert child.returncode == code, (args, child.returncode, child.stderr)
            if code == 0:
                assert not child.stderr
            else:
                assert not child.stdout
            return child

        assert run("retry-delay", "3").stdout == b'{"delay_ms":2000}\n'
        assert not requests
        expected = ("POST", "/service/retry/call",
                    b'{"toolName":"delay","input":{"attempt":18446744073709551615}}')
        args = ("--context", "remote", "retry-delay", attempt)
        assert run(*args).stdout == b'{"delay_ms":9007199254740993}\n'
        assert requests == [expected]
        for bad in [b'{}', b'{"delay_ms":null}', b'{"delay_ms":-1}',
                    b'{"delay_ms":"private-fixture-value"}', b'{"delay_ms":18446744073709551616}']:
            returned[0] = bad
            requests.clear()
            assert run(*args, code=1).stderr == b"service invocation failed: invalid output\n"
            assert requests == [expected]
        requests.clear()
        assert run("--context", "other", "retry-delay", attempt, code=2).stderr == b"unknown service\n"
        run("--context", "remote", "retry-delay", "-1", code=2)
        assert not requests
        returned[0] = b'{"unexpected":true}'
        assert run("--context", "remote", "service", "call", "retry", "delay").stdout == b'{"unexpected":true}\n'
        assert requests == [("POST", "/service/retry/call", b'{"toolName":"delay","input":{}}')]
    finally:
        server.shutdown()
        worker.join()
print("woctl retry-delay: local and explicit remote typed parity, single POST, lossless uint64, malformed output refusal, no request on invalid service, raw generic call unchanged")
