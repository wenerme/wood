"""Real native service protocol over the isolated pinned TLS provider."""
from contextlib import ExitStack
import hashlib
import http.server
import json
import pathlib
import runpy
import secrets
import subprocess
import sys
import tempfile

support = runpy.run_path(str(pathlib.Path(__file__).with_name("test-loopback.py")))
material, start = support["material"], support["start"]


class ServiceHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def reply(self, status, body, location=None):
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        if location:
            self.send_header("Location", location)
        self.end_headers()
        self.wfile.write(body)

    def record(self):
        self.server.paths.append((self.command, self.path, self.connection.version(), self.headers.get("Authorization")))

    def do_GET(self):
        self.record()
        if self.path != "/service/fixture/schema" or self.headers.get("Authorization") != "Bearer wood-fixture-only":
            self.reply(404, b"{}"); return
        body = {"tools": {self.server.method: {"inputSchema": {}, "annotations": {"readOnlyHint": True}}}}
        self.reply(200, json.dumps(body).encode())

    def do_POST(self):
        self.record()
        if self.path != "/service/fixture/call" or self.headers.get("Authorization") != "Bearer wood-fixture-only":
            self.reply(404, b"{}"); return
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.calls.append(data)
        if data["toolName"] != self.server.method:
            self.reply(404, b"{}"); return
        if data["input"] == {"mode": "redirect"}:
            self.reply(307, b"{}", f"https://127.0.0.1:{self.server.server_port}/never-follow"); return
        if data["input"] == {"mode": "oversize"}:
            try:
                self.reply(200, b'"' + b'x' * 5000 + b'"')
            except (BrokenPipeError, ConnectionResetError):
                pass
            return
        self.reply(200, json.dumps(data["input"], ensure_ascii=False, separators=(",", ":")).encode())


binary = pathlib.Path(sys.argv[1]).resolve()
original = hashlib.sha256(binary.read_bytes()).hexdigest()
with tempfile.TemporaryDirectory(prefix="wood-tls-service-ca-") as temp, ExitStack() as stack:
    root, wrong, good, mismatch = material(pathlib.Path(temp))
    server = start(stack, good, handler=ServiceHandler)
    bad_name = start(stack, mismatch, handler=ServiceHandler)
    server.calls, bad_name.calls = [], []
    def request(method, value, ca=root, target=server, scheme="https"):
        return subprocess.run([str(binary), f"{scheme}://127.0.0.1:{target.server_port}", str(ca), method, value], capture_output=True, timeout=8)
    payload = '{"large":9007199254740993,"text":"木", "null":null}'
    expected = {"large":9007199254740993,"text":"木","null":None}
    first = "server_" + secrets.token_hex(6)
    second = "server_" + secrets.token_hex(6)
    for method in (first, second):
        server.method = method
        result = request(method, payload)
        assert result.returncode == 0 and json.loads(result.stdout) == expected, (result.returncode, result.stderr, result.stdout)
        assert server.calls[-1] == {"toolName":method,"input":expected}
    # The original method is no longer discoverable. No invocation is sent.
    absent = request(first, payload)
    assert absent.returncode == 1 and absent.stdout == b""
    for mode in ("redirect", "oversize"):
        result = request(second, json.dumps({"mode":mode}))
        assert result.returncode == 1 and result.stdout == b"", (mode, result.returncode, result.stdout, result.stderr)
    before = list(server.paths)
    for ca, target, scheme in ((wrong,server,"https"),(root,bad_name,"https"),(root,server,"http")):
        result = request(second, payload, ca, target, scheme)
        assert result.returncode != 0 and result.stdout == b""
    assert server.paths == before and bad_name.paths == []
    assert [p[:2] for p in server.paths] == [
        ("GET","/service/fixture/schema"),("POST","/service/fixture/call"),
        ("GET","/service/fixture/schema"),("POST","/service/fixture/call"),
        ("GET","/service/fixture/schema"),
        ("GET","/service/fixture/schema"),("POST","/service/fixture/call"),
        ("GET","/service/fixture/schema"),("POST","/service/fixture/call")
    ], server.paths
    assert all(p[2:] == ("TLSv1.3","Bearer wood-fixture-only") for p in server.paths)
    assert len(server.calls) == 4
    assert hashlib.sha256(binary.read_bytes()).hexdigest() == original
print("actual Wood Service Runtime / req composition over AWS-LC TLS1.3: dynamic method, lossless integer, injected fixture auth, no POST on absent schema, no redirect/retry, response bound and CA/SAN rejection passed")
