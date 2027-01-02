import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {loadWoodCliRemote,REMOTE_LIMIT} from './remote-host.mjs';

const file=process.argv[2]??new URL('../../target/woctl-browser.wasm',import.meta.url);
const wasm=await readFile(file);
const module=await WebAssembly.compile(wasm);
const endpoint='http://127.0.0.1:43210';
const config=(origin=endpoint)=>({current_context:'remote',defaults:[],profiles:[
  {name:'local',entries:[]},
  {name:'remote',entries:[{key:'backend',value:'remote'},{key:'remote_url',value:origin},{key:'remote_service',value:'fixture'}]},
]});
const text=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
const response=(body,status=200,headers={})=>new Response(body,{status,headers});
const tool='server_only_'+Math.random().toString(36).slice(2);
const discovery=(supportsDryRun=true)=>JSON.stringify({tools:{[tool]:{title:'Fixture method',description:'Remote fixture',inputSchema:{type:'object'},annotations:{readOnlyHint:false,destructiveHint:true,supportsDryRun}}}});
const describe=['service','describe','fixture'];
const call=(input='{}')=>['service','call','fixture',tool,'--input',input];
function success(result){assert.equal(result.exitCode,0);assert.equal(text(result.stderr),'');return text(result.stdout);}
function failed(result){assert.equal(result.exitCode,1);assert.equal(text(result.stdout),'');assert.ok(text(result.stderr).includes('failed'));return result;}

test('actual Blood declarations drive Fetch, dynamic method and lossless bytes; no host parser',async()=>{
  const calls=[];
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    calls.push({url,...options});
    assert.equal(options.redirect,'error');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');
    assert.equal(options.referrerPolicy,'no-referrer');assert.equal(options.mode,'cors');
    assert.equal(options.headers.get('authorization'),null);
    if(options.method==='GET'){
      assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
      return response(discovery());
    }
    assert.equal(url,endpoint+'/service/fixture/call');
    assert.equal(options.headers.get('content-type'),'application/json');
    assert.equal(text(options.body),'{"toolName":"'+tool+'","input":{"n":9007199254740993}}');
    return response('{"n":9007199254740993}');
  }});
  const described=JSON.parse(success(await remote.run(describe,{config:config()})));
  assert.equal(described.operations[0].name,tool);
  assert.equal(described.operations[0].title,'Fixture method');
  assert.equal(described.operations[0].readOnly,false);
  assert.deepEqual(described.operations[0].annotations,{readOnlyHint:false,destructiveHint:true,supportsDryRun:true});
  assert.equal(success(await remote.run(call('{"n":9007199254740993}'),{config:config()})),'{"n":9007199254740993}\n');
  assert.deepEqual(calls.map(x=>x.method),['GET','POST']);
  const unsupported=await remote.run(['cat'],{config:config()});assert.equal(unsupported.abiError,'unsupported-command');
  assert.equal((await remote.run(['service','call','unknown',tool],{config:config()})).abiError,'unsupported-command');
  assert.equal((await remote.run(call('-'),{config:config()})).abiError,'unsupported-command');
  assert.equal(calls.length,2);
});

test('preflight is one GET then at most one POST; denied and failed preflight do not POST',async()=>{
  let allow=true,bad=false;const methods=[];
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(_url,options)=>{
    methods.push(options.method);
    if(options.method==='GET')return response(bad?'not-json':discovery(allow));
    assert.equal(text(options.body),'{"toolName":"'+tool+'","input":{"dryRun":true}}');
    return response(null,204);
  }});
  assert.equal(success(await remote.run(call('{"dryRun":true}'),{config:config()})),'null\n');
  assert.deepEqual(methods,['GET','POST']);
  methods.length=0;allow=false;
  failed(await remote.run(call('{"dryRun":true}'),{config:config()}));assert.deepEqual(methods,['GET']);
  methods.length=0;bad=true;
  failed(await remote.run(call('{"dryRun":true}'),{config:config()}));assert.deepEqual(methods,['GET']);
});

test('endpoint mismatch, redirect and failed POST never cause a second network request',async()=>{
  const calls=[];
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    calls.push({url,method:options.method,authorization:options.headers.get('authorization')});
    return response(null,302,{location:'http://127.0.0.1:43211/trap'});
  }});
  assert.deepEqual(await remote.run(call(),{config:config('http://127.0.0.1:43211'),authorization:'Bearer synthetic-test'}),
    {abiError:'endpoint-not-allowed'});
  assert.deepEqual(calls,[]);
  const redirected=failed(await remote.run(call(),{config:config(),authorization:'Bearer synthetic-test'}));
  assert.equal(redirected.transportError,'redirect-rejected');
  assert.deepEqual(calls,[{url:endpoint+'/service/fixture/call',method:'POST',authorization:'Bearer synthetic-test'}]);
  let post=0;
  const broken=await loadWoodCliRemote(module,{endpoint,fetchImpl:async()=>{post++;throw new TypeError('private body or URL');}});
  const failure=failed(await broken.run(call(),{config:config()}));
  assert.equal(failure.transportError,'fetch-failed');assert.equal(post,1);
  assert.ok(!text(failure.stderr).includes('private'));
  await assert.rejects(()=>remote.run(call(),{config:config(),env:{WOCTL_REMOTE_AUTHORIZATION:'synthetic'}}),/host-only/);
  await assert.rejects(()=>loadWoodCliRemote(module,{endpoint:'http://example.invalid:43210'}),/loopback/);
});

test('body limit is applied to actual decoded chunks, headers and output overflow; no automatic POST replay',async()=>{
  let calls=0,cancels=0,mode='chunks';
  const remote=await loadWoodCliRemote(module,{endpoint,maxResponseBytes:64,fetchImpl:async()=>{
    calls++;
    if(mode==='header')return response(new ReadableStream({cancel(){cancels++;}}),200,{'content-length':'65'});
    if(mode==='small')return response('{"ok":true}');
    if(mode==='exact')return response('{"v":"'+ 'x'.repeat(56)+'"}',200,{'content-length':'64'});
    let pulls=0;
    return response(new ReadableStream({
      pull(c){pulls++;c.enqueue(new Uint8Array(40));if(pulls>2)c.close();},
      cancel(){cancels++;},
    },{highWaterMark:0}));
  }});
  assert.equal(failed(await remote.run(call(),{config:config()})).transportError,'response-limit');
  assert.equal(calls,1);assert.equal(cancels,1);
  mode='header';assert.equal(failed(await remote.run(call(),{config:config()})).transportError,'response-limit');
  assert.equal(calls,2);assert.equal(cancels,2);
  mode='small';assert.deepEqual(await remote.run(call(),{config:config(),stdoutCapacity:1}),{abiError:'output-limit'});
  assert.equal(calls,3);
  assert.equal(success(await remote.run(call(),{config:config()})),'{"ok":true}\n');assert.equal(calls,4);
  mode='exact';assert.equal(success(await remote.run(call(),{config:config()})),'{"v":"'+ 'x'.repeat(56)+'"}\n');assert.equal(calls,5);
});

test('cancelled in-flight response cannot resume or affect a later invocation',async()=>{
  let resolveLate,admitFetch,lateCancelled=0,calls=0;
  const admitted=new Promise(resolve=>{admitFetch=resolve;});
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async()=>{
    calls++;
    if(calls===1){admitFetch();return new Promise(resolve=>{resolveLate=resolve;});}
    return response('{"fresh":true}');
  }});
  const controller=new AbortController();
  const stale=remote.run(call(),{config:config(),signal:controller.signal});
  await admitted;controller.abort();
  assert.deepEqual(await stale,{abiError:'cancelled'});
  assert.equal(success(await remote.run(call(),{config:config()})),'{"fresh":true}\n');
  resolveLate(response(new ReadableStream({cancel(){lateCancelled++;}})));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(lateCancelled,1);assert.equal(calls,2);
  const pre=new AbortController();pre.abort();
  assert.deepEqual(await remote.run(call(),{config:config(),signal:pre.signal}),{abiError:'cancelled'});
  assert.equal(calls,2);
});

test('deadline cancels a Fetch that ignores its signal without retries',async()=>{
  let calls=0,signal;
  const remote=await loadWoodCliRemote(module,{endpoint,timeoutMs:1000,fetchImpl:(_url,options)=>{
    calls++;signal=options.signal;return new Promise(()=>{});
  }});
  assert.deepEqual(await remote.run(call(),{config:config()}),{abiError:'timeout'});
  assert.equal(calls,1);assert.equal(signal.aborted,true);
});

test('admission rejects ambiguous or invalid call before fetch and ambiguous result after one POST',async()=>{
  const calls=[];
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(_url,options)=>{
    calls.push(options.method);
    return response('{"nested":{"a":1,"a":2}}');
  }});
  for(const args of [
    ['service','call','fixture','.','--input','{"dryRun":true}'],
    call('{"dryRun":true,"nested":{"a":1,"a":2}}'),
    call('{"a":1,"a":2}'),
  ]){
    assert.equal((await remote.run(args,{config:config()})).abiError,'unsupported-command');
    assert.deepEqual(calls,[]);
  }
  failed(await remote.run(call(),{config:config()}));
  assert.deepEqual(calls,['POST']);
});

test('remote --input - consumes one bounded raw JSON snapshot without host decoding or re-encoding',async()=>{
  const methods=[],encoder=new TextEncoder();
  let expected='{"n":9007199254740993,"text":"雪😀","empty":null}';
  let allow=true;
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(_url,options)=>{
    methods.push(options.method);
    if(options.method==='GET')return response(discovery(allow));
    assert.equal(text(options.body),'{"toolName":"'+tool+'","input":'+expected+'}');
    return response('{"ok":true}');
  }});
  for(const input of [encoder.encode(expected+'\n'),Buffer.from(expected+'\n')]){
    const pending=remote.run(call('-'),{config:config(),stdin:input});
    input.fill(0); // guest sees the admitted snapshot, never a later caller edit
    assert.equal(success(await pending),'{"ok":true}\n');
  }
  assert.deepEqual(methods,['POST','POST']);
  methods.length=0;
  for(const bad of [new Uint8Array(),new Uint8Array([255]),encoder.encode('{} {}'),
      encoder.encode('{"nested":{"a":1,"a":2}}'),encoder.encode('{"a":"\\uD800"}')]){
    assert.equal((await remote.run(call('-'),{config:config(),stdin:bad})).abiError,'unsupported-command');
    assert.deepEqual(methods,[]);
  }
  await assert.rejects(()=>remote.run(call('-'),{config:config(),stdin:new Uint8Array(REMOTE_LIMIT+1)}),/stdin length/);
  await assert.rejects(()=>remote.run(call('-'),{config:config(),stdin:'{"invalid":"type"}'}),/Uint8Array/);
  assert.deepEqual(methods,[]);
  // Unused stdin must not be parsed or included in any inline invocation.
  expected='null';
  assert.equal(success(await remote.run(call('null'),{config:config(),stdin:new Uint8Array([255])})),'{"ok":true}\n');
  assert.deepEqual(methods,['POST']);
  // JSON dryRun from stdin uses the same guest-owned preflight; a declined
  // schema never emits a POST. No JS inspection of stdin is required.
  expected='{"dryRun":true}';methods.length=0;
  assert.equal(success(await remote.run(call('-'),{config:config(),stdin:encoder.encode(expected)})),'{"ok":true}\n');
  assert.deepEqual(methods,['GET','POST']);
  methods.length=0;allow=false;
  failed(await remote.run(call('-'),{config:config(),stdin:encoder.encode(expected)}));
  assert.deepEqual(methods,['GET']);
});

test('remote description selects only the requested method or schema with one GET and no invocation',async()=>{
  const methods=[];
  const schema='{"tools":{"'+tool+'":{"title":"Fixture method","inputSchema":{"type":"object","x-number":1.00e+2},"outputSchema":{"type":"integer","x-max":9007199254740993},"annotations":{"readOnlyHint":false}},"legacy":{"inputSchema":{}}}}';
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);
    assert.equal(options.method,'GET');assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
    return response(schema);
  }});
  const selected=[...describe,'--method',tool];
  const filtered=success(await remote.run(selected,{config:config()}));
  assert.equal(filtered,'{"name":"fixture","operations":[{"name":"'+tool+'","inputSchema":{"type":"object","x-number":1.00e+2},"outputSchema":{"type":"integer","x-max":9007199254740993},"readOnly":false,"title":"Fixture method","annotations":{"readOnlyHint":false}}]}\n');
  assert.equal(success(await remote.run([...selected,'--schema','input'],{config:config()})),'{"type":"object","x-number":1.00e+2}\n');
  assert.equal(success(await remote.run([...selected,'--schema','output'],{config:config()})),'{"type":"integer","x-max":9007199254740993}\n');
  for(const [args,expected] of [
    [[...describe,'--method','missing'],'unknown operation\n'],
    [[...describe,'--method','legacy','--schema','output'],'operation has no output schema\n'],
  ]){
    const result=await remote.run(args,{config:config()});
    assert.equal(result.exitCode,2);assert.equal(text(result.stdout),'');assert.equal(text(result.stderr),expected);
  }
  assert.deepEqual(methods,['GET','GET','GET','GET','GET']);
  for(const args of [[...describe,'--schema','input'],[...selected,'--schema','unknown'],[...describe,'--method','']]){
    assert.equal((await remote.run(args,{config:config()})).abiError,'unsupported-command');
  }
  assert.equal(methods.length,5);
  // A subsequent full description is independent of the previous selector.
  assert.equal(JSON.parse(success(await remote.run(describe,{config:config()}))).operations.length,2);
  assert.deepEqual(methods,['GET','GET','GET','GET','GET','GET']);
});

test('explicit remote structural validation discovers once and never sends input or invokes',async()=>{
  const methods=[];
  let inputSchema='{"type":"object","properties":{"n":{"type":"integer","maximum":9007199254740993},"query":{"type":"string"},"id":{"type":"integer"}},"required":["n"],"additionalProperties":false,"oneOf":[{"required":["query"]},{"required":["id"]}]}';
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);
    assert.equal(url,endpoint+'/service/fixture/schema');
    assert.equal(options.method,'GET');assert.equal(options.body,undefined);
    return response('{"tools":{"'+tool+'":{"inputSchema":'+inputSchema+',"annotations":{"destructiveHint":true,"supportsDryRun":false}}}}');
  }});
  const validate=(input='{}',method=tool)=>['service','validate','fixture',method,'--input',input];
  assert.equal(success(await remote.run(validate('{"n":9007199254740993,"query":"雪"}'),{config:config()})),'{"valid":true}\n');
  const snapshot=Buffer.from('{"n":9007199254740993,"id":1}');
  const pending=remote.run(validate('-'),{config:config(),stdin:snapshot});snapshot.fill(0);
  assert.equal(success(await pending),'{"valid":true}\n');
  async function diagnostic(args,code,expected) {
    const result=await remote.run(args,{config:config()});
    assert.equal(result.exitCode,code);assert.equal(text(result.stdout),'');
    assert.deepEqual(JSON.parse(text(result.stderr)),expected);
    assert.ok(!text(result.stderr).includes('private-value'));
  }
  await diagnostic(validate('{"n":9007199254740994,"query":"private-value"}'),2,
    {code:'schema_mismatch',instancePath:'/n',schemaPath:'/properties/n/maximum',keyword:'maximum'});
  await diagnostic(validate('{"n":1,"query":"private-value","id":1}'),2,
    {code:'schema_mismatch',instancePath:'',schemaPath:'/oneOf',keyword:'oneOf'});
  await diagnostic(validate('{}','missing'),2,{code:'unknown_operation'});
  inputSchema='{"anyOf":[true,{"pattern":"(x)"}]}';
  await diagnostic(validate(),1,{code:'unsupported_schema',schemaPath:'/anyOf/1/pattern'});
  inputSchema='{"not":null}';
  await diagnostic(validate(),1,{code:'invalid_schema',schemaPath:'/not'});
  assert.deepEqual(methods,Array(7).fill('GET'));
  for(const [args,stdin] of [[validate('{'),undefined],[validate('-'),Buffer.from('{} {}')],[validate('{}',''),undefined],[validate('1e1000001'),undefined],[validate('{"a/b":{"~x":"private-value","~x":1}}'),undefined],[validate('-'),Buffer.from('{"a/b":{"~x":0,"~x":1}}')]]){
    const result=await remote.run(args,{config:config(),stdin});
    assert.equal(result.abiError,'unsupported-command');
    assert.equal(methods.length,7);
  }
});

test('compact remote operations discovers one dynamic contract without schema payloads or invoking',async()=>{
  const methods=[];
  const wire={tools:{
    [tool]:{title:'Fixture method',description:'Declared only',inputSchema:{type:'object',required:['n','a/b',''],properties:{n:{type:'integer'}}},outputSchema:{type:'integer'},annotations:{readOnlyHint:true,destructiveHint:false,supportsDryRun:true}},
    empty:{inputSchema:{required:[]}},conditional:{inputSchema:{oneOf:[{required:['a']},{required:['b']}]}},
    malformed:{inputSchema:{required:[1]}},duplicate:{inputSchema:{required:['x','x']}},
  }};
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);assert.equal(options.method,'GET');assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
    return response(JSON.stringify(wire));
  }});
  const compact=JSON.parse(success(await remote.run([...describe,'--operations'],{config:config()})));
  assert.deepEqual(compact,{name:'fixture',operations:[
    {name:tool,description:'Declared only',required:['n','a/b',''],readOnly:true,title:'Fixture method',annotations:{readOnlyHint:true,destructiveHint:false,supportsDryRun:true}},
    {name:'empty',required:[],readOnly:false},{name:'conditional',readOnly:false},{name:'malformed',readOnly:false},{name:'duplicate',readOnly:false},
  ]});
  assert.deepEqual(methods,['GET']);
  const selected=JSON.parse(success(await remote.run([...describe,'--operations','--read-only'],{config:config()})));
  assert.deepEqual(selected,{name:'fixture',operations:[compact.operations[0]]});
  assert.deepEqual(methods,['GET','GET']);
  assert.equal((await remote.run([...describe,'--read-only'],{config:config()})).abiError,'unsupported-command');
  for(const extra of [['--method',tool],['--schema','input']]){
    assert.equal((await remote.run([...describe,'--operations',...extra],{config:config()})).abiError,'unsupported-command');
  }
  assert.deepEqual(methods,['GET','GET']);
  const full=JSON.parse(success(await remote.run(describe,{config:config()})));
  assert.deepEqual(full.operations[0].inputSchema,wire.tools[tool].inputSchema);
  assert.deepEqual(full.operations[0].outputSchema,wire.tools[tool].outputSchema);
  assert.deepEqual(methods,['GET','GET','GET']);
});

test('stepped remote reports known result and schema projection errors without leaking provider data',async()=>{
  let mode='output';const methods=[];
  const marker='private-fixture-value';
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);
    if(mode==='output'){
      assert.equal(options.method,'POST');assert.equal(url,endpoint+'/service/fixture/call');
      return response('{"nested":{"x":"'+marker+'","x":1}}');
    }
    if(mode==='definition'){
      assert.equal(options.method,'GET');assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
      return response('{"tools":{"'+tool+'":{"inputSchema":{"type":"object","future":"'+marker+'","future":1}}}}');
    }
    if(mode==='status')return response(marker,403);
    if(mode==='wire')return response('{"tools":{"'+tool+'":{"inputSchema":null}}}');
    throw new TypeError(marker);
  }});
  const check=async(args,expected)=>{
    const result=failed(await remote.run(args,{config:config()}));
    assert.equal(text(result.stderr),expected);assert.ok(!text(result.stderr).includes(marker));
    return result;
  };
  await check(call(),'service invocation failed: invalid output\n');
  assert.deepEqual(methods,['POST']);
  mode='definition';await check(describe,'service discovery failed: invalid definition\n');
  assert.deepEqual(methods,['POST','GET']);
  mode='status';await check(call(),'service invocation failed\n');
  mode='wire';await check(describe,'service discovery failed\n');
  mode='transport';assert.equal((await check(call(),'service invocation failed\n')).transportError,'fetch-failed');
  assert.deepEqual(methods,['POST','GET','POST','GET','POST']);
});

test('declared metadata is explicit, reduced and never substitutes configured routing identity',async()=>{
  const methods=[];let wire={service:{id:'provider-object',name:'Declared fixture',provider:'example',readOnly:false,future:'private-extension'},identities:['private-selector','other-selector'],principalBinding:true,tools:{[tool]:{inputSchema:{}}},future:'private-root-extension'};
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);assert.equal(options.method,'GET');assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
    return response(JSON.stringify(wire));
  }});
  const args=[...describe,'--metadata'];
  const shown=success(await remote.run(args,{config:config()}));
  assert.deepEqual(JSON.parse(shown),{configuredId:'fixture',metadata:{declaredService:{id:'provider-object',name:'Declared fixture',provider:'example',readOnly:false},identityCount:2,principalBinding:true}});
  assert.ok(!shown.includes('private-')&&!shown.includes('other-selector'));
  assert.deepEqual(methods,['GET']);
  for(const conflict of [['--operations'],['--method',tool],['--schema','input']]){
    assert.equal((await remote.run([...args,...conflict],{config:config()})).abiError,'unsupported-command');
  }
  assert.deepEqual(methods,['GET']);
  const full=JSON.parse(success(await remote.run(describe,{config:config()})));
  assert.deepEqual(full,{name:'fixture',operations:[{name:tool,inputSchema:{},readOnly:false}]});
  assert.deepEqual(JSON.parse(success(await remote.run([...describe,'--operations'],{config:config()}))),{name:'fixture',operations:[{name:tool,readOnly:false}]});
  wire={tools:{},service:{},identities:[]};
  assert.deepEqual(JSON.parse(success(await remote.run(args,{config:config()}))),{configuredId:'fixture',metadata:{declaredService:{},identityCount:0}});
  wire={tools:{}};
  assert.deepEqual(JSON.parse(success(await remote.run(args,{config:config()}))),{configuredId:'fixture'});
  assert.deepEqual(methods,Array(5).fill('GET'));
});

test('output sample validation selects only the discovered output contract; no sample reaches transport',async()=>{
  let outputSchema='{"type":"integer","maximum":9007199254740993}';const methods=[];
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);assert.equal(options.method,'GET');assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
    assert.equal(options.headers.get('authorization'),null);
    return response('{"tools":{'+JSON.stringify(tool)+':{"inputSchema":{"type":"string"},"outputSchema":'+outputSchema+'},"legacy":{"inputSchema":{}}}}');
  }});
  const validate=(sample,method=tool)=>['service','validate','fixture',method,'--output',sample];
  assert.equal(success(await remote.run(validate('9007199254740993'),{config:config()})),'{"valid":true}\n');
  const sample=Buffer.from('9007199254740993');
  const pending=remote.run(validate('-'),{config:config(),stdin:sample});sample.fill(0);
  assert.equal(success(await pending),'{"valid":true}\n');
  const diag=async(args,code,expected)=>{
    const result=await remote.run(args,{config:config()});
    assert.equal(result.exitCode,code);assert.equal(text(result.stdout),'');
    assert.deepEqual(JSON.parse(text(result.stderr)),expected);
    assert.ok(!text(result.stderr).includes('private-output-value'));
  };
  await diag(validate('9007199254740994'),2,{code:'schema_mismatch',instancePath:'',schemaPath:'/maximum',keyword:'maximum'});
  await diag(validate('"private-output-value"'),2,{code:'schema_mismatch',instancePath:'',schemaPath:'/type',keyword:'type'});
  await diag(validate('null','legacy'),2,{code:'missing_output_schema'});
  await diag(validate('null','missing'),2,{code:'unknown_operation'});
  outputSchema='{"pattern":"(a)"}';
  await diag(validate('null'),1,{code:'unsupported_schema',schemaPath:'/pattern'});
  assert.deepEqual(methods,Array(7).fill('GET'));
  for(const [args,stdin] of [[validate('{'),undefined],[validate('-'),Buffer.from('{} {}')],[validate('1e1000001'),undefined],[validate('{"a":1,"a":2}'),undefined],[[...validate('-'),'--input','-'],Buffer.from('null')]]){
    assert.equal((await remote.run(args,{config:config(),stdin})).abiError,'unsupported-command');
  }
  assert.deepEqual(methods,Array(7).fill('GET'));
});

test('explicit Wode tools export projects operation declarations only and never invokes',async()=>{
  const methods=[];const wire={service:{id:'private-declaration'},identities:['private-selector'],principalBinding:true,tools:{
    [tool]:{title:'',description:'Fixture',inputSchema:{type:'object'},outputSchema:{type:'integer'},annotations:{readOnlyHint:false,supportsDryRun:false},future:'private-tool-extension'},
    legacy:{inputSchema:{}},empty:{inputSchema:{},annotations:{}},
  }};
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);assert.equal(options.method,'GET');assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
    return response(JSON.stringify(wire));
  }});
  const args=[...describe,'--wode-tools'];
  const exported=success(await remote.run(args,{config:config()}));
  assert.deepEqual(JSON.parse(exported),{tools:{
    [tool]:{title:'',description:'Fixture',inputSchema:{type:'object'},outputSchema:{type:'integer'},annotations:{readOnlyHint:false,supportsDryRun:false}},
    legacy:{inputSchema:{}},empty:{inputSchema:{},annotations:{}},
  }});
  assert.ok(!exported.includes('private-'));assert.deepEqual(methods,['GET']);
  for(const conflict of [['--metadata'],['--operations'],['--method',tool],['--schema','input']]){
    assert.equal((await remote.run([...args,...conflict],{config:config()})).abiError,'unsupported-command');
  }
  assert.deepEqual(methods,['GET']);
});

test('supported bounded patterns validate remote samples locally with discovery-only GETs',async()=>{
  const methods=[];
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);
    assert.equal(url,endpoint+'/service/fixture/schema');
    assert.equal(options.method,'GET');assert.equal(options.body,undefined);
    return response(JSON.stringify({tools:{[tool]:{
      inputSchema:{type:'string',pattern:'^x+$'},outputSchema:{type:'string',pattern:'^a+$'}
    }}}));
  }});
  const args=(flag,value)=>['service','validate','fixture',tool,flag,JSON.stringify(value)];
  assert.equal(success(await remote.run(args('--input','xxx'),{config:config()})),'{"valid":true}\n');
  assert.equal(success(await remote.run(args('--output','aaa'),{config:config()})),'{"valid":true}\n');
  for(const [flag,value] of [['--input','xxY'],['--output','aaY']]){
    const fail=await remote.run(args(flag,value),{config:config()});
    assert.equal(fail.exitCode,2);assert.equal(text(fail.stdout),'');
    assert.deepEqual(JSON.parse(text(fail.stderr)),{code:'schema_mismatch',instancePath:'',schemaPath:'/pattern',keyword:'pattern'});
  }
  assert.deepEqual(methods,Array(4).fill('GET'));
});

test('typed search command invokes only explicit selected service and preserves open Wode result bytes',async()=>{
  const calls=[];
  let result='{"items":[{"url":"https://fixture.test/result","title":"Fixture","vendor":9007199254740993,"score":1.00e+2}],"nextCursor":"opaque","extension":false}';
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    calls.push(options.method);
    assert.equal(url,endpoint+'/service/fixture/call');
    assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(text(options.body)),{toolName:'search',input:{query:'portable',limit:1,offset:1}});
    return response(result);
  }});
  const args=['search','portable','--service','fixture','--limit','1','--offset','1'];
  assert.equal(success(await remote.run(args,{config:config()})),result+'\n');
  for(const invalid of [
    ['search','portable'],['search','portable','--service','other'],
    ['search','portable','--service','fixture','--limit','0'],['search',' ','--service','fixture'],
  ]){
    assert.equal((await remote.run(invalid,{config:config()})).abiError,'unsupported-command');
  }
  assert.deepEqual(calls,['POST']);
  result='{"items":[{"url":null}]}';
  const bad=failed(await remote.run(args,{config:config()}));
  assert.equal(text(bad.stderr),'service invocation failed: invalid output\n');
  assert.deepEqual(calls,['POST','POST']);
});

test('typed retry-delay remote command uses identical declared operation and validates response',async()=>{
  const cfg=config();
  cfg.profiles[1].entries.find(e=>e.key==='remote_service').value='retry';
  const calls=[];
  let returned='{"delay_ms":9007199254740993}';
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    calls.push([url,options.method,text(options.body)]);
    assert.equal(options.headers.get('authorization'),null);
    return response(returned);
  }});
  const args=['retry-delay','18446744073709551615'];
  assert.equal(success(await remote.run(args,{config:cfg})),'{"delay_ms":9007199254740993}\n');
  const expected=[endpoint+'/service/retry/call','POST','{"toolName":"delay","input":{"attempt":18446744073709551615}}'];
  assert.deepEqual(calls,[expected]);
  for(const bad of ['{}','{"delay_ms":null}','{"delay_ms":-1}','{"delay_ms":"private-fixture-value"}','{"delay_ms":18446744073709551616}']){
    returned=bad;
    calls.length=0;
    assert.equal(text(failed(await remote.run(args,{config:cfg})).stderr),'service invocation failed: invalid output\n');
    assert.deepEqual(calls,[expected]);
  }
  calls.length=0;
  assert.equal((await remote.run(args,{config:config()})).abiError,'unsupported-command');
  assert.equal((await remote.run(['retry-delay','-1'],{config:cfg})).abiError,'unsupported-command');
  assert.deepEqual(calls,[]);
  returned='{"unexpected":true}';
  assert.equal(success(await remote.run(['service','call','retry','delay','--input','{}'],{config:cfg})),'{"unexpected":true}\n');
  assert.equal(calls.length,1); // generic call retains native arbitrary JSON output
});

test('explicit checked call has one discovery, at most one invocation, and checked result parity',async()=>{
  let methods=[],schema={tools:{run:{inputSchema:{type:'integer'},outputSchema:{type:'integer'}}}},result='9007199254740993';
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push(options.method);
    if(options.method==='GET'){
      assert.equal(url,endpoint+'/service/fixture/schema');assert.equal(options.body,undefined);
      return response(JSON.stringify(schema));
    }
    assert.equal(url,endpoint+'/service/fixture/call');
    assert.equal(text(options.body),'{"toolName":"run","input":1}');
    return response(result);
  }});
  const args=(input='1')=>['service','call','fixture','run','--checked','--input',input];
  assert.equal(success(await remote.run(args(),{config:config()})),'9007199254740993\n');
  assert.deepEqual(methods,['GET','POST']);
  methods=[];
  let out=await remote.run(args('"private-fixture-input"'),{config:config()});
  assert.equal(out.exitCode,2);assert.equal(text(out.stderr),'checked call failed: invalid input\n');assert.deepEqual(methods,['GET']);
  methods=[];result='"private-fixture-output"';
  out=await remote.run(args(),{config:config()});
  assert.equal(out.exitCode,1);assert.equal(text(out.stderr),'checked call failed: invalid output\n');assert.deepEqual(methods,['GET','POST']);
  methods=[];delete schema.tools.run.outputSchema;
  out=await remote.run(args(),{config:config()});
  assert.equal(out.exitCode,2);assert.equal(text(out.stderr),'checked call requires output schema\n');assert.deepEqual(methods,['GET']);
  methods=[];schema.tools.run.outputSchema={'$ref':'https://example.invalid/never-fetch.json'};
  out=await remote.run(args(),{config:config()});
  assert.equal(out.exitCode,1);assert.equal(text(out.stderr),'checked call failed: unusable schema\n');assert.deepEqual(methods,['GET']);
  methods=[];
  assert.equal((await remote.run(args('{'),{config:config()})).abiError,'unsupported-command');
  assert.deepEqual(methods,[]);
  // Existing raw operation bypasses discovery and typed structural checking.
  assert.equal(success(await remote.run(['service','call','fixture','run','--input','1'],{config:config()})),'"private-fixture-output"\n');
  assert.deepEqual(methods,['POST']);
});

test('explicit dry-run flag preserves payload and uses one advertised preflight including checked calls',async()=>{
  const methods=[];
  let support=true;
  const remote=await loadWoodCliRemote(module,{endpoint,fetchImpl:async(url,options)=>{
    methods.push([options.method,options.body===undefined?null:text(options.body)]);
    if(options.method==='GET'){
      assert.equal(url,endpoint+'/service/fixture/schema');
      return response(JSON.stringify({tools:{preview:{
        inputSchema:{type:'object',properties:{n:{type:'integer'},dryRun:{const:true}},required:['n','dryRun']},
        outputSchema:{type:'object'},annotations:{supportsDryRun:support},
      }}}));
    }
    assert.equal(url,endpoint+'/service/fixture/call');
    return response('{"fixture":true}');
  }});
  const argv=['service','call','fixture','preview'];
  const input='{"n":9007199254740993}';
  const payload='{"toolName":"preview","input":{"n":9007199254740993,"dryRun":true}}';
  for(const flags of [['--dry-run'],['--checked','--dry-run']]){
    methods.length=0;
    assert.equal(success(await remote.run([...argv,...flags,'--input',input],{config:config()})),'{"fixture":true}\n');
    assert.deepEqual(methods,[['GET',null],['POST',payload]]);
    support=false;methods.length=0;
    failed(await remote.run([...argv,...flags,'--input',input],{config:config()}));
    assert.deepEqual(methods,[['GET',null]]);
    support=true;
  }
  methods.length=0;
  assert.equal(success(await remote.run([...argv,'--dry-run','--input','{"n":9007199254740993,"dryRun":true}'],{config:config()})),'{"fixture":true}\n');
  assert.deepEqual(methods,[['GET',null],['POST',payload]]);
  methods.length=0;
  for(const bad of ['null','[]','{"dryRun":false}','{"dryRun":null}','{"dryRun":"true"}','{"dryRun":true,"dryRun":true}']){
    assert.equal((await remote.run([...argv,'--dry-run','--input',bad],{config:config()})).abiError,'unsupported-command');
  }
  assert.deepEqual(methods,[]);
  assert.equal(success(await remote.run([...argv,'--input','{"dryRun":false}'],{config:config()})),'{"fixture":true}\n');
  assert.deepEqual(methods,[['POST','{"toolName":"preview","input":{"dryRun":false}}']]);
});
