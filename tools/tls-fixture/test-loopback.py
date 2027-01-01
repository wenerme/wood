"""Disposable loopback TLS fixture. No public endpoint, user credentials or redirects followed."""
from contextlib import ExitStack
import http.server
import pathlib
import ssl
import subprocess
import sys
import tempfile
import threading

def run(*args, **kwargs):
    return subprocess.run(args, check=True, capture_output=True, **kwargs)

def material(tmp):
    def ca(name):
        key=tmp/f"{name}.key"; cert=tmp/f"{name}.pem"
        run("openssl","req","-x509","-newkey","rsa:2048","-nodes","-keyout",str(key),"-out",str(cert),"-days","1","-subj",f"/CN={name}","-addext","basicConstraints=critical,CA:TRUE","-addext","keyUsage=critical,keyCertSign,cRLSign")
        return key,cert
    key,root=ca("Wood isolated test CA")
    _,wrong=ca("Untrusted isolated CA")
    def leaf(name,san):
        lk=tmp/f"{name}.key"; csr=tmp/f"{name}.csr"; cert=tmp/f"{name}.pem"; ext=tmp/f"{name}.ext"
        ext.write_text(f"basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nextendedKeyUsage=serverAuth\nsubjectAltName={san}\n")
        run("openssl","req","-newkey","rsa:2048","-nodes","-keyout",str(lk),"-out",str(csr),"-subj","/CN=not-used")
        run("openssl","x509","-req","-in",str(csr),"-CA",str(root),"-CAkey",str(key),"-CAcreateserial","-days","1","-sha256","-extfile",str(ext),"-out",str(cert))
        return lk,cert
    good=leaf("good","IP:127.0.0.1"); mismatch=leaf("mismatch","DNS:wrong.invalid")
    return root,wrong,good,mismatch

class Handler(http.server.BaseHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args): pass
    def do_GET(self):
        self.server.paths.append((self.path,self.connection.version()))
        if self.path=="/redirect":
            self.send_response(307)
            self.send_header("Location", "https://127.0.0.1:"+str(self.server.server_port)+"/followed")
            data=b"redirect"
        else:
            self.send_response(200);data=b"trusted loopback"
        self.send_header("Content-Length",str(len(data)))
        self.send_header("Connection","close")
        self.end_headers();self.wfile.write(data)

def start(stack,pair,version=ssl.TLSVersion.TLSv1_3,handler=Handler):
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),handler)
    server.paths=[]
    stack.callback(server.server_close)
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version=ctx.maximum_version=version
    ctx.load_cert_chain(str(pair[1]),str(pair[0]))
    ctx.set_alpn_protocols(["http/1.1"])
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
    stack.callback(server.shutdown)
    return server

def main():
    binary = str(pathlib.Path(sys.argv[1]).resolve())
    with tempfile.TemporaryDirectory(prefix="wood-tls-loopback-") as td, ExitStack() as stack:
        root,wrong,good,mismatch=material(pathlib.Path(td))
        valid=start(stack,good);bad_name=start(stack,mismatch);old_tls=start(stack,good,ssl.TLSVersion.TLSv1_2)
        def request(server,path,ca,scheme="https",policy="fixture-private"):
            return subprocess.run([binary,f"{scheme}://127.0.0.1:{server.server_port}{path}",str(ca),policy],capture_output=True,timeout=8)
        ok=request(valid,"/positive",root)
        assert (ok.returncode,ok.stdout)==(0,b"200\ntrusted loopback"),(ok.returncode,ok.stdout,ok.stderr)
        redirected=request(valid,"/redirect",root)
        assert (redirected.returncode,redirected.stdout)==(0,b"307\nredirect"),(redirected.returncode,redirected.stdout,redirected.stderr)
        for server,ca,scheme in [(valid,wrong,"https"),(bad_name,root,"https"),(old_tls,root,"https"),(valid,root,"http")]:
            failed=request(server,"/never",ca,scheme)
            assert failed.returncode!=0 and failed.stdout==b"",(failed.returncode,failed.stdout,failed.stderr)
        strict=request(valid,"/never",root,policy="strict")
        assert strict.returncode!=0 and strict.stdout==b""
        nonloop=subprocess.run([binary,"https://not-a-host.invalid",str(root),"fixture-private"],capture_output=True,timeout=8)
        assert nonloop.returncode==2 and nonloop.stdout==b""
        assert valid.paths==[("/positive","TLSv1.3"),("/redirect","TLSv1.3")],valid.paths
        assert bad_name.paths==[] and old_tls.paths==[],(bad_name.paths,old_tls.paths)
    print("actual AWS-LC TLS1.3 HTTP positive, no redirects, wrong CA/name, TLS1.2-only, cleartext, strict private-address and non-loopback rejection passed")

if __name__ == "__main__":
    main()
