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
metadata = [{}]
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
                'annotations': {'readOnlyHint':True,'destructiveHint':False,'supportsDryRun':True}}, 'legacy':{'inputSchema':{}}},
                **metadata[0]})
        else:
            self.reply(404, {'secret':secret})

    def do_POST(self):
        if not self.record(): return
        if self.path != '/service/demo/call':
            self.reply(404, {'secret':secret}); return
        raw = self.rfile.read(int(self.headers['Content-Length']))
        payload = json.loads(raw)
        assert set(payload) == {'toolName','input'}, payload
        if payload['toolName'] == 'search':
            assert payload['input']=={'query':'portable','limit':1,'offset':1},payload
            self.reply(200, {'items':[{'url':'https://fixture.test/result','title':'Fixture','vendor':9007199254740993}], 'nextCursor':'opaque'})
        elif payload['toolName'] == 'redirect':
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
        assert json.loads(run('service','list','--type','builtin.retry')) == ['retry']
        assert json.loads(run('service','list','--query','RETRY')) == ['retry']
        assert json.loads(run('service','get','retry'))=={'id':'retry','type':'builtin.retry','description':'Retry policy','readOnly':True}
        run('service','get','retry','--key',code=2)
        run('service','get','unknown',code=2)
        assert json.loads(run('--context','invalid-http','service','get','demo',auth=False))=={'id':'demo','type':'remote','readOnly':False}
        run('--context','invalid-http','service','get','demo','--key',auth=False,code=2)
        assert not requests
        assert json.loads(run('service','list','--type','builtin.retry','--query','missing')) == []
        assert json.loads(run('--context','invalid-http','service','list','--query','DEMO',auth=False)) == ['demo']
        assert json.loads(run('--context','invalid-http','service','list','--query','example.test',auth=False)) == []
        assert not requests
        assert json.loads(run('--context','loopback','service','list','--type','remote')) == ['demo']
        assert json.loads(run('--context','loopback','service','list','--type','REMOTE','--details')) == {
          'context':'loopback','backend':'remote','source':'remote-config','instances':[],'types':[]}
        run('--context','loopback','service','list','--type','',code=2)
        assert json.loads(run('service','type','list'))==[{'id':'builtin.retry','description':'Retry policy','hasPublicConfigSchema':True,'declaredMethodCount':1}]
        assert json.loads(run('service','type','list','--query','missing'))==[]
        assert json.loads(run('--context','invalid-http','service','type','list',auth=False))==[{'id':'remote','hasPublicConfigSchema':False}]
        assert not requests
        retry_schema=json.loads('{"type":"object","properties":{"initial_ms":{"type":"integer","minimum":1,"maximum":18446744073709551615},"maximum_ms":{"type":"integer","minimum":1,"maximum":18446744073709551615}},"required":["initial_ms","maximum_ms"],"additionalProperties":false}')
        assert json.loads(run('service','type','info','builtin.retry'))=={'id':'builtin.retry','description':'Retry policy','publicConfigSchema':retry_schema}
        assert json.loads(run('service','type','info','builtin.retry','--schema'))==retry_schema
        assert json.loads(run('service','type','validate-config','builtin.retry','--input','{"initial_ms":10,"maximum_ms":25}'))=={'valid':True}
        run('service','type','validate-config','builtin.retry','--input','{"initial_ms":0,"maximum_ms":25}',code=2)
        run('service','type','validate-config','builtin.retry','--input','-',code=2,input_bytes=b'not JSON')
        run('--context','invalid-http','service','type','validate-config','remote','--input','-',code=2,auth=False,input_bytes=b'not JSON')
        assert not requests
        methods=json.loads(run('service','type','info','builtin.retry','--methods'))
        local=json.loads(run('service','describe','retry'))
        assert methods=={'id':'builtin.retry','operations':local['operations']}
        method_args=('service','type','method','builtin.retry','delay')
        assert json.loads(run(*method_args))==local['operations'][0]
        assert json.loads(run(*method_args,'--schema','input'))==local['operations'][0]['inputSchema']
        assert json.loads(run(*method_args,'--schema','output'))==local['operations'][0]['outputSchema']
        run(*method_args,'--schema','unknown',code=2)
        run('service','type','method','builtin.retry','missing',code=2)
        run('--context','invalid-http','service','type','method','remote','anything',code=2,auth=False)
        validate_args=('service','type','validate','builtin.retry','delay')
        assert json.loads(run(*validate_args,'--input','{"attempt":3}'))=={'valid':True}
        assert json.loads(run(*validate_args,'--output','-',input_bytes=b'{"delay_ms":0}'))=={'valid':True}
        run(*validate_args,'--input','{"attempt":-1}',code=2,expected_error={'code':'schema_mismatch','instancePath':'/attempt','schemaPath':'/properties/attempt/minimum','keyword':'minimum'})
        run(*validate_args,'--input','{}','--output','-',code=2)
        run('--context','invalid-http','service','type','validate','remote','anything','--input','-',code=2,auth=False)
        assert not requests
        run('service','type','info','builtin.retry','--schema','--methods',code=2)
        assert json.loads(run('--context','loopback','service','type','info','remote'))=={'id':'remote'}
        run('--context','loopback','service','type','info','remote','--methods',code=2)
        run('--context','loopback','service','type','info','remote','--schema',code=2)
        assert json.loads(run('--context','invalid-http','service','type','info','remote',auth=False))=={'id':'remote'}
        assert not requests
        details = json.loads(run('--context','loopback','service','list','--details'))
        assert details == {'context':'loopback','backend':'remote','source':'remote-config',
          'instances':[{'id':'demo','type':'remote','readOnly':False}],'types':[{'id':'remote'}]}
        for bad in ['invalid-http','invalid-tls','invalid-authority']:
            # Listing describes only the configured identifier, not endpoint viability.
            assert json.loads(run('--context',bad,'service','list',auth=False)) == ['demo']
        assert not requests
        start=len(requests)
        search_args=('--context','loopback','search','portable','--service','demo','--limit','1','--offset','1')
        assert json.loads(run(*search_args))=={'items':[{'url':'https://fixture.test/result','title':'Fixture','vendor':9007199254740993}], 'nextCursor':'opaque'}
        assert requests[start:]==[('POST','/service/demo/call',secret)]
        for wrong in [
          ('--context','loopback','search','portable'),
          ('--context','loopback','search','portable','--service','missing'),
          ('--context','loopback','search','portable','--service','demo','--limit','0'),
          ('--context','loopback','search',' ','--service','demo'),
        ]:
            run(*wrong,code=2)
        assert requests[start:]==[('POST','/service/demo/call',secret)]
        full_without_metadata=run('--context','loopback','service','describe','demo')
        schema=json.loads(full_without_metadata)
        assert [o['name'] for o in schema['operations']] == [method,'legacy']
        assert schema['operations'][0]['title'] == 'Fixture method'
        assert schema['operations'][0]['readOnly'] is True
        assert schema['operations'][0]['annotations'] == {'readOnlyHint':True,'destructiveHint':False,'supportsDryRun':True}
        # Explicit reduced metadata and compatibility of the original projections.
        describe=('--context','loopback','service','describe','demo')
        begin=len(requests)
        operations_without_metadata=run(*describe,'--operations')
        selected=json.loads(run(*describe,'--operations','--read-only'))
        assert selected=={'name':'demo','operations':[json.loads(operations_without_metadata)['operations'][0]]}
        run(*describe,'--read-only',code=2)
        run(*describe,'--operations','--read-only','--metadata',code=2)
        assert run(*describe,'--metadata')==b'{"configuredId":"demo"}\n'
        assert requests[begin:]==[('GET','/service/demo/schema',secret)]*3
        identity='private-selector-'+uuid.uuid4().hex
        second_identity='another-selector-'+uuid.uuid4().hex
        principal='private-principal-'+uuid.uuid4().hex
        credential='private-credential-'+uuid.uuid4().hex
        metadata[0]={
          'service':{'id':'declared-provider-id','name':'Declared service','provider':'fixture',
                     'readOnly':False,'future':credential},
          'identities':[identity,second_identity,identity],'principalBinding':True,
          'principal':principal,'authorization':credential,'headers':{'authorization':credential},
        }
        begin=len(requests)
        reduced=run(*describe,'--metadata')
        assert reduced==(
          b'{"configuredId":"demo","metadata":{"declaredService":{"id":"declared-provider-id",'
          b'"name":"Declared service","provider":"fixture","readOnly":false},'
          b'"identityCount":3,"principalBinding":true}}\n'
        )
        assert requests[begin:]==[('GET','/service/demo/schema',secret)]
        for withheld in [identity,second_identity,principal,credential]:
            assert withheld.encode() not in reduced
        assert run(*describe)==full_without_metadata
        assert run(*describe,'--operations')==operations_without_metadata
        assert requests[begin:]==[('GET','/service/demo/schema',secret)]*3
        begin=len(requests)
        exported=run(*describe,'--wode-tools')
        assert json.loads(exported)=={'tools':{method:{
          'title':'Fixture method','description':'Added after executable was built',
          'inputSchema':input_schema[0],'outputSchema':{'type':'integer'},
          'annotations':{'readOnlyHint':True,'destructiveHint':False,'supportsDryRun':True}},
          'legacy':{'inputSchema':{}}}}
        for withheld in [identity,second_identity,principal,credential,'declared-provider-id']:
            assert withheld.encode() not in exported
        assert requests[begin:]==[('GET','/service/demo/schema',secret)]
        begin=len(requests)
        for conflict in [('--metadata',),('--operations',),('--method',method),('--schema','input')]:
            run(*describe,'--wode-tools',*conflict,code=2)
        assert len(requests)==begin
        begin=len(requests)
        for conflict in [('--operations',),('--method',method),('--schema','input')]:
            run(*describe,'--metadata',*conflict,code=2)
        assert len(requests)==begin
        # Missing, present empty, and explicit false are distinct declarations.
        metadata[0]={'service':{},'identities':[]}
        assert run(*describe,'--metadata')==b'{"configuredId":"demo","metadata":{"declaredService":{},"identityCount":0}}\n'
        metadata[0]={'service':{'readOnly':False}}
        assert run(*describe,'--metadata')==b'{"configuredId":"demo","metadata":{"declaredService":{"readOnly":false}}}\n'
        metadata[0]={}
        assert run(*describe,'--metadata')==b'{"configuredId":"demo"}\n'
        assert requests[begin:]==[('GET','/service/demo/schema',secret)]*3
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
        # Validate saved output against the server's declared output schema,
        # not its input contract. An output sample never crosses the transport.
        validate_output=('--context','loopback','service','validate','demo')
        begin=len(requests)
        assert run(*validate_output,method,'--output','9007199254740993')==b'{"valid":true}\n'
        assert run(*validate_output,method,'--output','-',input_bytes=b'9007199254740993')==b'{"valid":true}\n'
        run(*validate_output,method,'--output','"private-output-value"',code=2,
          expected_error={'code':'schema_mismatch','instancePath':'','schemaPath':'/type','keyword':'type'})
        run(*validate_output,'legacy','--output','null',code=2,expected_error={'code':'missing_output_schema'})
        run(*validate_output,'missing','--output','null',code=2,expected_error={'code':'unknown_operation'})
        assert requests[begin:]==[('GET','/service/demo/schema',secret)]*5
        begin=len(requests)
        run(*validate_output,method,'--input','-','--output','-',input_bytes=b'null',code=2)
        run(*validate_output,method,'--output','{',code=2)
        run(*validate_output,method,'--output','1e1000001',code=1,expected_error={'code':'validation_limit'})
        run(*validate_output,method,'--output','{"a":0,"a":1}',code=2,
          expected_error={'code':'invalid_instance','instancePath':'/a'})
        assert len(requests)==begin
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
print('woctl loopback: dynamic discovery/call, validation and reduced metadata GET-only, stable binary, host auth and transport limits passed')
