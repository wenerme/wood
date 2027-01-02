#!/usr/bin/env python3
"""Independent real localhost HTTP streaming fixture. No remote provider or auth."""
import os
from pathlib import Path
import selectors
import socket
import socketserver
import subprocess
import sys
import threading
import time


class Fixture(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(self, path):
        self.path = path
        self.requests = []
        self.release = threading.Event()
        self.closed_by_peer = threading.Event()
        self.failure = []
        super().__init__(("127.0.0.1", 0), Handler)

    def handle_error(self, request, client_address):
        self.failure.append("fixture handler raised")


class Handler(socketserver.BaseRequestHandler):
    def handle(self):
        sock = self.request
        sock.settimeout(8)
        head = b""
        while b"\r\n\r\n" not in head:
            data = sock.recv(4096)
            if not data:
                raise AssertionError("request EOF before head")
            head += data
            if len(head) > 8192:
                raise AssertionError("request head too large")
        first = head.split(b"\r\n", 1)[0]
        self.server.requests.append(first)
        if first != f"GET {self.server.path} HTTP/1.1".encode():
            raise AssertionError("unexpected request")
        path = self.server.path
        if path == "/gated":
            sock.sendall(b"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nConnection: close\r\n\r\n6\r\nfirst\n\r\n")
            # The test harness only releases the remainder after observing
            # the real Blood sink's first bytes on stdout. No sleep-based
            # inference and no response EOF before that observation.
            if not self.server.release.wait(7):
                raise AssertionError("first output did not precede EOF")
            sock.sendall(b"7\r\nsecond\n\r\n0\r\n\r\n")
        elif path == "/stop-head":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 100\r\nConnection: close\r\n\r\n")
            self.wait_closed(sock)
        elif path == "/stop-chunk":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 100\r\nConnection: close\r\n\r\nfirst\n")
            self.wait_closed(sock)
        elif path == "/overflow":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 9\r\nConnection: close\r\n\r\nabc\n")
            if not self.server.release.wait(7):
                raise AssertionError("bounded first chunk not delivered")
            sock.sendall(b"over\n")
        elif path == "/truncated":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 99\r\nConnection: close\r\n\r\nshort\n")
        elif path == "/timeout":
            sock.sendall(b"HTTP/1.1 200 OK\r\nContent-Length: 100\r\nConnection: close\r\n\r\n")
            self.wait_closed(sock)
        elif path == "/redirect":
            port = self.server.server_address[1]
            sock.sendall(f"HTTP/1.1 307 Temporary Redirect\r\nLocation: http://127.0.0.1:{port}/never\r\nContent-Length: 6\r\nConnection: close\r\n\r\nredir\n".encode())
        else:
            raise AssertionError("unrecognized fixture route")

    def wait_closed(self, sock):
        try:
            data = sock.recv(1)
            if data == b"":
                self.server.closed_by_peer.set()
        except ConnectionResetError:
            self.server.closed_by_peer.set()


def observe_prefix(process, marker):
    data = b""
    end = time.monotonic() + 5
    with selectors.DefaultSelector() as sel:
        sel.register(process.stdout, selectors.EVENT_READ)
        while marker not in data:
            left = end - time.monotonic()
            if left <= 0 or not sel.select(left):
                raise AssertionError("no first callback before server EOF")
            part = os.read(process.stdout.fileno(), 4096)
            if not part:
                raise AssertionError("process ended before expected chunk")
            data += part
    return data


def case(binary, path, mode, cap, timeout, code, output, diagnostic=None, gate=None, peer_close=False):
    with Fixture(path) as server:
        t = threading.Thread(target=server.serve_forever, daemon=True)
        t.start()
        try:
            url = f"http://127.0.0.1:{server.server_address[1]}{path}"
            p = subprocess.Popen([str(binary), url, mode, str(cap), str(timeout)],
                                 stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0)
            try:
                prefix = b""
                if gate is not None:
                    prefix = observe_prefix(p, gate)
                    # The server is still blocked, so finishing here could
                    # only be an incorrect premature stream completion.
                    assert not server.release.is_set()
                    assert p.poll() is None
                    server.release.set()
                tail, err = p.communicate(timeout=10)
                assert p.returncode == code, (path, p.returncode, err)
                actual = prefix + tail
                if callable(output):
                    assert output(actual), (path, actual)
                elif output is not None:
                    assert actual == output, (path, actual)
                assert b"open_bodies=0 dials=1\n" in err, (path, err)
                if diagnostic:
                    assert diagnostic in err, (path, err)
                # Verify cleanup from the server side before stopping it.
                if peer_close:
                    assert server.closed_by_peer.wait(2), (path, "peer did not close")
                assert server.requests == [f"GET {path} HTTP/1.1".encode()], server.requests
                assert not server.failure, server.failure
            finally:
                server.release.set()
                if p.poll() is None:
                    p.kill()
                    p.communicate(timeout=2)
        finally:
            server.shutdown()
            t.join(timeout=3)


def main():
    binary = Path(sys.argv[1]).resolve()
    case(binary, "/gated", "complete", 13, 6000, 0, b"HEAD 200\nfirst\nsecond\n", gate=b"first\n")
    case(binary, "/stop-head", "head-stop", 64, 3000, 3, b"HEAD 200\n", b"cancelled\n", peer_close=True)
    case(binary, "/stop-chunk", "chunk-stop", 64, 3000, 3,
         lambda out: out.startswith(b"HEAD 200\n") and 0<len(out[len(b"HEAD 200\n"):])<=6 and b"first\n".startswith(out[len(b"HEAD 200\n"):]),
         b"cancelled\n", peer_close=True)
    case(binary, "/overflow", "complete", 4, 6000, 4, b"HEAD 200\nabc\n", b"HTTP response exceeded body limit\n", gate=b"abc\n")
    case(binary, "/truncated", "complete", 128, 3000, 4, None, b"HTTP response failed\n")
    case(binary, "/timeout", "complete", 64, 1500, 4, b"HEAD 200\n", b"timeout\n", peer_close=True)
    case(binary, "/redirect", "complete", 6, 3000, 0, b"HEAD 307\nredir\n")
    print("native HTTP stream: first chunk before EOF, head/chunk cancellation socket close, exact cap/overflow, truncation/timeout, no redirect, one dial and zero open body handles")


if __name__ == "__main__":
    main()
