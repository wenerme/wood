#!/usr/bin/env python3
"""Native CLI remote profile, dynamic schema/call and transport refusal gates."""
import hashlib
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import uuid

exe = Path(sys.argv[1] if len(sys.argv) > 1 else 'target/woctl').resolve()
binary_sha = hashlib.sha256(exe.read_bytes()).hexdigest()
method = 'late_' + uuid.uuid4().hex
next_method = 'changed_' + uuid.uuid4().hex
secret = 'Bearer fixture-only-' + uuid.uuid4().hex
current = [method]
input_schema = [{"type":"object","x-max":9007199254740993}]
requests = []
redirect_followed = []

class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *args):
        pass

    def reply(self, status, value, headers=None):
        raw = json.dumps(value, separators=(',', ':')).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Connection', 'close')
        for key, val in (headers or {}).items():
            self.send_header(key, val)
        self.end_headers()
        try:
            self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError):
            pass
        self.close_connection = True

    def record(self):
        requests.append((self.command,self.path,self.headers.get('Authorization')))
        if self.path == '/should-not-follow':
            redirect_followed.append(self.path)
            self.reply(500, {'forbidden': True})
            return False
        if self.headers.get('Authorization') != secret:
            self.reply(401, {'secret': secret})
            return False
        return True

    def do_GET(self):
        if not self.record(): return
        if self.path == '/service/demo/schema':
            self.reply(200, {'tools': {current[0]: {
                'inputSchema': input_schema[0], 'outputSchema': {'type':'integer'},
                'description': 'Added after executable was built', 'title': 'Fixture method',
                'annotations': {'readOnlyHint':True,'destructiveHint':False,'supportsDryRun':True}}, 'legacy':{'inputSchema':{}}}})
        else:
            self.reply(404, {'secret':secret})

    def do_POST(self):
        if not self.record(): return
        if self.path != '/service/demo/call':
            self.reply(404, {'secret':secret}); return
        raw = self.rfile.read(int(self.headers['Content-Length']))
        payload = json.loads(raw)
        assert set(payload) == {'toolName','input'}, payload
        if payload['toolName'] == 'redirect':
            self.reply(302, {'secret':secret}, {'Location':'/should-not-follow'})
        elif payload['toolName'] == 'oversized':
            self.reply(200, {'data':'x' * (2 * 1024 * 1024)})
        elif payload['toolName'] != current[0]:
            self.reply(404, {'secret':secret})
        else:
            self.reply(200, {'method':current[0], 'input':payload['input']})

with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, tempfile.TemporaryDirectory() as temp:
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        url = 'http://127.0.0.1:' + str(server.server_port)
        config = Path(temp) / 'contexts.json'
        def profile(name, endpoint):
            return {'name':name,'entries':[{'key':'backend','value':'remote'},
              {'key':'remote_url','value':endpoint},{'key':'remote_service','value':'demo'}]}
        config.write_text(json.dumps({'current_context':'local','defaults':[], 'profiles':[
          {'name':'local','entries':[]},
          profile('invalid-http','http://example.test:80'),profile('invalid-tls',url.replace('http:','https:')),
          profile('invalid-authority',url+'@example.test')]}))
        env = {'WOCTL_CONFIG':str(config), 'WOCTL_REMOTE_AUTHORIZATION':secret}
        def run(*args, code=0, auth=True, input_bytes=None, expected_error=None):
            overrides = env if auth else {'WOCTL_CONFIG':str(config)}
            p = subprocess.run([exe,*args], env=overrides, capture_output=True,input=input_bytes,timeout=15,check=False)
            assert p.returncode == code, (args,p.returncode,p.stderr)
            assert secret.encode() not in p.stdout + p.stderr
            if code == 0: assert not p.stderr,(args,p.stderr)
            else: assert not p.stdout and p.stderr,(args,p.stdout,p.stderr)
            if expected_error is not None: assert json.loads(p.stderr)==expected_error, (args,p.stderr)
            return p.stdout
        # Build the usable profile entirely through product CLI commands,
        # not manual file edits. Settings must not contact the endpoint.
        assert run('context','create','loopback',auth=False)==b'loopback\n'
        for key,value in [('backend','remote'),('remote_url',url),('remote_service','demo')]:
            assert json.loads(run('--context','loopback','context','set',key,value,auth=False))=={'context':'loopback','key':key,'changed':True}
            assert json.loads(run('--context','loopback','context','get',key,auth=False))=={'context':'loopback','key':key,'present':True,'source':'profile','value':value}
        assert not requests
        assert json.loads(run('service','list')) == ['retry'] and not requests
        assert json.loads(run('--context','loopback','service','list')) == ['demo'] and not requests
        details = json.loads(run('--context','loopback','service','list','--details'))
        assert details == {'context':'loopback','backend':'remote','source':'remote-config',
          'instances':[{'id':'demo','type':'remote','readOnly':False}],'types':[{'id':'remote'}]}
        for bad in ['invalid-http','invalid-tls','invalid-authority']:
            # Listing describes only the configured identifier, not endpoint viability.
            assert json.loads(run('--context',bad,'service','list',auth=False)) == ['demo']
        assert not requests
        schema=json.loads(run('--context','loopback','service','describe','demo'))
        assert [o['name'] for o in schema['operations']] == [method,'legacy']
        assert schema['operations'][0]['title'] == 'Fixture method'
        assert schema['operations'][0]['readOnly'] is True
        assert schema['operations'][0]['annotations'] == {'readOnlyHint':True,'destructiveHint':False,'supportsDryRun':True}
        begin=len(requests)
        assert json.loads(run('--context','loopback','service','describe','demo','--method',method)) == {'name':'demo','operations':[schema['operations'][0]]}
        assert json.loads(run('--context','loopback','service','describe','demo','--method',method,'--schema','input')) == schema['operations'][0]['inputSchema']
        assert json.loads(run('--context','loopback','service','describe','demo','--method',method,'--schema','output')) == schema['operations'][0]['outputSchema']
        run('--context','loopback','service','describe','demo','--method','missing',code=2)
        run('--context','loopback','service','describe','demo','--method','legacy','--schema','output',code=2)
        assert len(requests)==begin+5 and all(item[0]=='GET' for item in requests[begin:])
        begin=len(requests)
        run('--context','loopback','service','describe','demo','--schema','input',code=2)
        run('--context','loopback','service','describe','demo','--method',method,'--schema','unsupported',code=2)
        assert len(requests)==begin
        assert json.loads(run('--context','loopback','service','call','demo',method,'--input','{"large":9007199254740993,"empty":null}')) == {'method':method,'input':{'large':9007199254740993,'empty':None}}
        stdin_fixture = '{"large":9007199254740993,"text":"雪😀","empty":null}'.encode('utf-8')
        assert json.loads(run('--context','loopback','service','call','demo',method,'--input','-',input_bytes=stdin_fixture)) == {'method':method,'input':{'large':9007199254740993,'text':'雪😀','empty':None}}
        before=len(requests)
        for invalid in [b'',b'\xff',b'{} {}',b'{"nested":{"a":1,"a":2}}',b'{"a":"\\uD800"}']:
            run('--context','loopback','service','call','demo',method,'--input','-',code=2,input_bytes=invalid)
            assert len(requests)==before
        # Explicit discovery-only validation: the server-only method's schema
        # changes after the binary exists; exactly one GET for each admitted input.
        prefix=('--context','loopback','service','validate','demo')
        start=len(requests)
        run(*prefix,method,code=1,expected_error={'code':'unsupported_schema','schemaPath':'/x-max'})
        input_schema[0]={'type':'object','properties':{'large':{'type':'integer','maximum':9007199254740993},
          'query':{'type':'string'},'id':{'type':'integer'}},'required':['large'],'additionalProperties':False,
          'oneOf':[{'required':['query']},{'required':['id']}]}
        assert json.loads(run(*prefix,method,'--input','{"large":9007199254740993,"query":"雪"}'))=={'valid':True}
        assert json.loads(run(*prefix,method,'--input','-',input_bytes=b'{"large":9007199254740993,"id":1}'))=={'valid':True}
        run(*prefix,method,'--input','{"large":9007199254740994,"query":"not echoed"}',code=2,
          expected_error={'code':'schema_mismatch','instancePath':'/large','schemaPath':'/properties/large/maximum','keyword':'maximum'})
        run(*prefix,method,'--input','{"large":1,"query":"not echoed","id":1}',code=2,
          expected_error={'code':'schema_mismatch','instancePath':'','schemaPath':'/oneOf','keyword':'oneOf'})
        run(*prefix,'missing',code=2,expected_error={'code':'unknown_operation'})
        before_limit=len(requests)
        run(*prefix,method,'--input','1e1000001',code=1,expected_error={'code':'validation_limit'})
        assert len(requests)==before_limit, 'instance admission limit must not trigger discovery'
        input_schema[0]={'not':None}
        run(*prefix,method,code=1,expected_error={'code':'invalid_schema','schemaPath':'/not'})
        input_schema[0]={'type':'object','x-max':9007199254740993}
        assert len(requests)==start+7 and all(r[:2]==('GET','/service/demo/schema') for r in requests[start:])
        before=len(requests)
        run(*prefix,method,'--input','{',code=2)
        run(*prefix,method,'--input','-',input_bytes=b'{} {}',code=2)
        run(*prefix,method,'--input','{"a/b":{"~x":"not echoed","~x":1}}',code=2,
          expected_error={'code':'invalid_instance','instancePath':'/a~1b/~0x'})
        run(*prefix,method,'--input','-',input_bytes=b'{"a/b":{"~x":0,"~x":1}}',code=2,
          expected_error={'code':'invalid_instance','instancePath':'/a~1b/~0x'})
        run(*prefix,'',code=2)
        assert len(requests)==before
        current[0] = next_method
        schema=json.loads(run('--context','loopback','service','describe','demo'))
        assert [o['name'] for o in schema['operations']] == [next_method,'legacy']
        assert json.loads(run('--context','loopback','service','call','demo',next_method,'--input','null')) == {'method':next_method,'input':None}
        run('--context','loopback','service','call','demo',method,code=1)
        before=len(requests)
        run('--context','loopback','service','describe','other',code=2)
        assert len(requests)==before
        for bad in ['invalid-http','invalid-tls','invalid-authority']:
            run('--context',bad,'service','describe','demo',code=2)
        assert len(requests)==before
        run('--context','loopback','service','describe','demo',code=1,auth=False)
        before_redirect=len(requests)
        run('--context','loopback','service','call','demo','redirect',code=1)
        assert not redirect_followed and len(requests)==before_redirect+1
        before_oversized=len(requests)
        run('--context','loopback','service','call','demo','oversized',code=1)
        assert len(requests)==before_oversized+1
        assert hashlib.sha256(exe.read_bytes()).hexdigest() == binary_sha
        assert secret not in config.read_text()
        hidden=subprocess.run([exe,'env','WOCTL_REMOTE_AUTHORIZATION'],env=env,capture_output=True,timeout=15)
        assert hidden.returncode==1 and hidden.stdout==b'' and hidden.stderr==b''
    finally:
        server.shutdown()
        worker.join(timeout=5)
print('woctl loopback: dynamic discovery/call, validation GET-only, stable binary, host auth and transport limits passed')
