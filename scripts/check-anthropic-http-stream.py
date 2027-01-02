#!/usr/bin/env python3
"""End-to-end synthetic Anthropic SSE over actual localhost native HTTP."""
import json
import os
from pathlib import Path
import re
import selectors
import socketserver
import subprocess
import sys
import threading
import time


def sse(event):
    payload = json.dumps(event, ensure_ascii=False, separators=(",", ":")).encode()
    return b"event: " + event["type"].encode() + b"\ndata: " + payload + b"\n\n"


EVENTS = [
    {"type":"message_start","message":{"type":"message","id":"msg_fixture","model":"fixture",
     "role":"assistant","content":[],"usage":{"input_tokens":10,"output_tokens":0},
     "stop_reason":None,"stop_sequence":None}},
    {"type":"content_block_start","index":0,"content_block":{"type":"tool_use","id":"call_fixture",
     "name":"fixture_capture","input":{}}},
    {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta","partial_json":'{"n":'}},
    {"type":"content_block_delta","index":0,"delta":{"type":"input_json_delta",
     "partial_json":'9007199254740993,"text":"雪"}'}},
    {"type":"content_block_stop","index":0},
    {"type":"message_delta","delta":{"stop_reason":"tool_use","stop_sequence":None},
     "usage":{"output_tokens":3}},
    {"type":"message_stop"},
]
FRAMES = [sse(e) for e in EVENTS]
FIRST = b"".join(FRAMES[:3])
ALL = b"".join(FRAMES)
FAULT = sse({"type":"error","error":{"type":"overloaded_error","message":"fixture synthetic failure"}})
BAD_SUFFIX = b"\xff\n\n"
EXPECTED_TOOL = {
    "name": "fixture_capture",
    "input_schema": {"type":"object","properties":{"n":{"type":"integer"},"text":{"type":"string"}},
                     "required":["n","text"]},
}
EXPECTED_REQUEST = {"model":"fixture","max_tokens":32,"messages":[{"role":"user","content":"fixture only"}],
                    "stream":True,"tools":[EXPECTED_TOOL]}
EXPECTED_RESULT = {"type":"message","id":"msg_fixture","model":"fixture","role":"assistant",
                   "content":[{"type":"tool_use","id":"call_fixture","name":"fixture_capture",
                               "input":{"n":9007199254740993,"text":"雪"}}],
                   "usage":{"input_tokens":10,"output_tokens":3},
                   "stop_reason":"tool_use","stop_sequence":None}


def chunk(data):
    return f"{len(data):x}\r\n".encode() + data + b"\r\n"


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(self, scenario):
        self.scenario = scenario
        self.requests = []
        self.release = threading.Event()
        self.closed = threading.Event()
        self.failure = []
        super().__init__(("127.0.0.1", 0), Handler)

    def handle_error(self, request, client_address):
        self.failure.append("fixture handler failed")


class Handler(socketserver.BaseRequestHandler):
    def handle(self):
        sock = self.request
        sock.settimeout(8)
        head = b""
        while b"\r\n\r\n" not in head:
            data = sock.recv(4096)
            assert data
            head += data
            assert len(head) <= 16384
        raw, body = head.split(b"\r\n\r\n", 1)
        first, *lines = raw.split(b"\r\n")
        self.server.requests.append(first)
        assert first == f"POST /{self.server.scenario}/v1/messages HTTP/1.1".encode()
        headers = {}
        for line in lines:
            name, value = line.split(b":", 1)
            headers.setdefault(name.lower(), []).append(value.strip())
        assert headers[b"anthropic-version"] == [b"2023-06-01"]
        assert headers[b"content-type"] == [b"application/json"]
        assert b"authorization" not in headers and b"x-api-key" not in headers
        size = int(headers[b"content-length"][0])
        assert 0 < size < 4096
        while len(body) < size:
            part = sock.recv(size-len(body))
            assert part
            body += part
        assert len(body) == size and json.loads(body) == EXPECTED_REQUEST

        scenario = self.server.scenario
        regular = b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream; charset=utf-8\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n"
        if scenario == "complete":
            sock.sendall(regular + chunk(FIRST))
            # No terminal events and no HTTP EOF until a typed callback
            # in the executable produced the actual marker on stdout.
            assert self.server.release.wait(7)
            second = FRAMES[3]
            # Split the raw UTF-8 sequence across separate HTTP chunks.
            split = second.index("雪".encode()) + 1
            sock.sendall(chunk(second[:split]))
            sock.sendall(chunk(second[split:]) + chunk(b"".join(FRAMES[4:])) + b"0\r\n\r\n")
        elif scenario == "cancel":
            # This malformed suffix would fail framing if examined.
            sock.sendall(regular + chunk(FIRST + BAD_SUFFIX))
            self.wait_closed()
        elif scenario == "fault":
            sock.sendall(regular + chunk(FAULT + BAD_SUFFIX))
            self.wait_closed()
        elif scenario == "truncated":
            sock.sendall(regular + chunk(FIRST + FRAMES[3][:-1]) + b"0\r\n\r\n")
        elif scenario == "missing":
            sock.sendall(regular + chunk(FIRST) + b"0\r\n\r\n")
        elif scenario == "http-truncated":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nContent-Length: 65536\r\nConnection: close\r\n\r\n" + FIRST)
        elif scenario == "status":
            sock.sendall(b"HTTP/1.1 429 Too Many Requests\r\nContent-Type: text/event-stream\r\nContent-Length: 100\r\nConnection: close\r\n\r\n")
            self.wait_closed()
        elif scenario == "media":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 100\r\nConnection: close\r\n\r\n")
            self.wait_closed()
        else:
            raise AssertionError(scenario)

    def wait_closed(self):
        try:
            if self.request.recv(1) == b"":
                self.server.closed.set()
        except ConnectionResetError:
            self.server.closed.set()


def observe(process, marker):
    data = b""
    deadline = time.monotonic() + 5
    with selectors.DefaultSelector() as sel:
        sel.register(process.stdout, selectors.EVENT_READ)
        while marker not in data:
            remaining = deadline - time.monotonic()
            assert remaining > 0 and sel.select(remaining), "typed event not delivered before EOF"
            part = os.read(process.stdout.fileno(), 4096)
            assert part, "process stopped before typed marker"
            data += part
    return data


def validate_counts(scenario, stderr):
    match = re.search(rb"sse_received=(\d+) sse_consumed=(\d+)\n", stderr)
    assert match, stderr
    received, consumed = map(int, match.groups())
    assert 0 <= consumed <= received
    expected = {
        "complete": len(ALL), "cancel": len(FIRST), "fault": len(FAULT),
        "truncated": len(FIRST + FRAMES[3][:-1]), "missing": len(FIRST),
        "status": 0, "media": 0,
    }
    if scenario in expected:
        assert consumed == expected[scenario], (scenario, received, consumed, expected[scenario])
    if scenario in ("complete","truncated","missing","status","media"):
        assert received == consumed
    if scenario in ("cancel","fault"):
        # Transport split points may differ; verify the exact acknowledged
        # frame prefix and the exact unconsumed portion that reached the
        # consumer. Bytes that were never delivered belong to the socket.
        assert received <= expected[scenario] + len(BAD_SUFFIX)
        assert received-consumed <= len(BAD_SUFFIX)
        print(f"{scenario}: received={received} consumed={consumed} unconsumed={received-consumed}")


def run_case(binary, scenario, outcome, gate=False, close=False):
    with Server(scenario) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{server.server_address[1]}/{scenario}/v1"
            mode = "cancel" if scenario == "cancel" else "complete"
            p = subprocess.Popen([str(binary), base, mode], stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0)
            try:
                prefix = b""
                if gate:
                    prefix = observe(p, b"typed input_json_delta\n")
                    assert p.poll() is None and not server.release.is_set()
                    server.release.set()
                tail, err = p.communicate(timeout=10)
                output = prefix + tail
                expected_rc = 0 if outcome == "completed" else 3
                assert p.returncode == expected_rc, (scenario,p.returncode,output,err)
                assert b"open_bodies=0 dials=1\n" in err
                assert f"OUTCOME {outcome}\n".encode() in output
                assert output.count(b"OUTCOME ") == 1
                validate_counts(scenario, err)
                if scenario == "complete":
                    lines = output.decode().splitlines()
                    assert lines[:2] == ["typed input_json_delta", "OUTCOME completed"]
                    assert json.loads(lines[2]) == EXPECTED_RESULT
                    assert len(lines) == 3
                elif scenario == "fault":
                    assert output == b"typed error\nOUTCOME provider_fault\n"
                elif scenario in ("cancel","truncated","missing"):
                    assert output == b"typed input_json_delta\n" + f"OUTCOME {outcome}\n".encode()
                elif scenario in ("media","status"):
                    assert output == f"OUTCOME {outcome}\n".encode()
                if close:
                    assert server.closed.wait(2), (scenario,"socket not closed")
                assert server.requests == [f"POST /{scenario}/v1/messages HTTP/1.1".encode()]
                assert not server.failure
            finally:
                server.release.set()
                if p.poll() is None:
                    p.kill()
                    p.communicate(timeout=2)
        finally:
            server.shutdown()
            thread.join(timeout=2)


def main():
    binary = Path(sys.argv[1]).resolve()
    for scenario,outcome,gate,close in [
        ("complete","completed",True,False),
        ("cancel","cancelled",False,True),
        ("fault","provider_fault",False,True),
        ("truncated","truncated_frame",False,False),
        ("missing","missing_terminal",False,False),
        ("http-truncated","transport_error",False,False),
        ("status","http_429",False,True),
        ("media","invalid_content_type",False,True),
    ]:
        run_case(binary, scenario, outcome, gate, close)
    print("localhost Anthropic SSE: typed delta before gated EOF; exact typed final tool JSON and usage; explicit cancellation/fault/truncation/missing terminal/HTTP and media admission; no replay, zero open body handles")


if __name__ == "__main__":
    main()
