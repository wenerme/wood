#!/usr/bin/env python3
"""Native checked calls: explicit GET, at most one POST, same schema snapshot."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import tempfile
import threading

exe = Path(sys.argv[1] if len(sys.argv) > 1 else "target/woctl").resolve()
requests = []
schema = {"tools": {"run": {"inputSchema": {"type": "integer"}, "outputSchema": {"type": "integer"}}}}
response = [b"9007199254740993"]


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def reply(self, payload):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        assert self.path == "/service/fixture/schema"
        requests.append(("GET", None))
        self.reply(json.dumps(schema).encode())

    def do_POST(self):
        assert self.path == "/service/fixture/call"
        payload = self.rfile.read(int(self.headers["Content-Length"]))
        requests.append(("POST", payload))
        self.reply(response[0])


with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server, tempfile.TemporaryDirectory() as directory:
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        url = f"http://127.0.0.1:{server.server_port}"
        path = Path(directory) / "contexts.json"
        path.write_text(json.dumps({
            "current_context": "local", "defaults": [],
            "profiles": [{"name": "local", "entries": []}, {"name": "remote", "entries": [
                {"key": "backend", "value": "remote"},
                {"key": "remote_url", "value": url},
                {"key": "remote_service", "value": "fixture"},
            ]}],
        }))
        env = {"WOCTL_CONFIG": str(path)}
        def run(*args, code=0):
            child = subprocess.run([exe, *args], env=env, capture_output=True, timeout=15)
            assert child.returncode == code, (args, child.returncode, child.stderr)
            if code == 0:
                assert not child.stderr
                return child.stdout
            assert not child.stdout
            return child.stderr

        assert run("service", "call", "retry", "delay", "--checked", "--input", '{"attempt":3}') == b'{"delay_ms":2000}\n'
        assert not requests
        args = ("--context", "remote", "service", "call", "fixture", "run")
        expected = [("GET", None), ("POST", b'{"toolName":"run","input":1}')]
        assert run(*args, "--checked", "--input", "1") == b"9007199254740993\n"
        assert requests == expected
        requests.clear()
        assert run(*args, "--checked", "--input", '"private-fixture-input"', code=2) == b"checked call failed: invalid input\n"
        assert requests == expected[:1]
        requests.clear()
        response[0] = b'"private-fixture-output"'
        assert run(*args, "--checked", "--input", "1", code=1) == b"checked call failed: invalid output\n"
        assert requests == expected
        requests.clear()
        del schema["tools"]["run"]["outputSchema"]
        assert run(*args, "--checked", "--input", "1", code=2) == b"checked call requires output schema\n"
        assert requests == expected[:1]
        requests.clear()
        schema["tools"]["run"]["outputSchema"] = {"$ref": "https://example.invalid/never-fetch.json"}
        assert run(*args, "--checked", "--input", "1", code=1) == b"checked call failed: unusable schema\n"
        assert requests == expected[:1]
        requests.clear()
        assert run(*args, "--checked", "--input", "{", code=2) == b"invalid JSON input\n"
        assert not requests
        assert run(*args, "--input", "1") == b'"private-fixture-output"\n'
        assert requests == expected[1:]
    finally:
        server.shutdown()
        worker.join()
print("woctl checked call: explicit GET then at most one POST, input/output, missing/unsupported schema, no effect for malformed input; unchecked remains direct")
