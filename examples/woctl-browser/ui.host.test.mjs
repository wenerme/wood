import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {loadWoodCli} from './host.mjs';
import {loadWoodCliRemote} from './remote-host.mjs';
import {fixtureProfile,invokeWoctlUI} from './ui.mjs';

const file=process.argv[2]??new URL('../../target/woctl-browser.wasm',import.meta.url);
const module=await WebAssembly.compile(await readFile(file));
const endpoint='http://127.0.0.1:43210';
const decoder=new TextDecoder('utf-8',{fatal:true});
const base={module,mode:'local',argvJSON:'["retry-delay","3"]',envJSON:'{}',configJSON:'',stdin:'',endpoint};
const config=JSON.stringify(fixtureProfile(endpoint,'fixture'));
const describe='["service","describe","fixture"]';
const call=JSON.stringify(['service','call','fixture','new_server_method','--input','{"n":9007199254740993}']);
function text(bytes){return decoder.decode(bytes);}
function success(result){assert.equal(result.exitCode,0);return text(result.stdout);}
function fixtureFetch(calls){
  return async(url,options)=>{
    calls.push({url,method:options.method,body:options.body,auth:options.headers.get('authorization')});
    assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
    if(options.method==='GET')return new Response('{"tools":{"new_server_method":{"inputSchema":{"type":"object"}}}}');
    assert.equal(text(options.body),'{"toolName":"new_server_method","input":{"n":9007199254740993}}');
    return new Response('{"n":9007199254740993}');
  };
}
const remoteLoader=calls=>(wasm,options)=>loadWoodCliRemote(wasm,{...options,fetchImpl:fixtureFetch(calls)});

test('shared UI invocation uses explicit local/remote mode with the compiled guest, no implicit fallback',async()=>{
  const local=await loadWoodCli(module),calls=[],loadRemote=remoteLoader(calls);
  assert.deepEqual(JSON.parse(success(await invokeWoctlUI({...base,local},{loadRemote}))),{delay_ms:2000});
  assert.equal((await invokeWoctlUI({...base,local,argvJSON:describe,configJSON:config},{loadRemote})).exitCode,2);
  assert.equal(calls.length,0); // Profile alone cannot select remote Fetch
  const result=await invokeWoctlUI({...base,mode:'remote',argvJSON:describe,configJSON:config},{loadRemote});
  assert.equal(JSON.parse(success(result)).operations[0].name,'new_server_method');
  assert.equal(success(await invokeWoctlUI({...base,mode:'remote',argvJSON:call,configJSON:config},{loadRemote})),'{"n":9007199254740993}\n');
  assert.deepEqual(calls.map(x=>[x.url,x.method,x.auth]),[[endpoint+'/service/fixture/schema','GET',null],[endpoint+'/service/fixture/call','POST',null]]);
});

test('remote UI snapshots do not access local persistence or stdin and require explicit config/approved endpoint',async()=>{
  const calls=[],loadRemote=remoteLoader(calls);
  const store={load(){throw Error('storage read');},save(){throw Error('storage write');}};
  const remote={...base,mode:'remote',argvJSON:describe,configJSON:config,configStore:store,stdin:'not-sent'};
  assert.equal(JSON.parse(success(await invokeWoctlUI(remote,{loadRemote}))).operations[0].name,'new_server_method');
  assert.equal(calls.length,1);
  assert.deepEqual(await invokeWoctlUI({...remote,configJSON:''},{loadRemote}),{abiError:'config-required'});
  assert.deepEqual(await invokeWoctlUI({...remote,endpoint:'http://127.0.0.1:43211'},{loadRemote}),{abiError:'endpoint-not-allowed'});
  await assert.rejects(()=>invokeWoctlUI({...remote,endpoint:'https://example.invalid'},{loadRemote}),/loopback/);
  await assert.rejects(()=>invokeWoctlUI({...remote,envJSON:'{"WOCTL_REMOTE_AUTHORIZATION":"fixture"}'},{loadRemote}),/host-only/);
  assert.equal(calls.length,1);
  assert.equal((await invokeWoctlUI({...remote,configJSON:'{malformed'},{loadRemote})).abiError,'invalid-request');
  assert.equal(calls.length,1);
});

test('streaming UI source crosses guest chunk boundary losslessly and never selects storage or remote',async()=>{
  const calls=[],loadRemote=remoteLoader(calls),chunks=[];
  // The multibyte character intentionally straddles the 16 KiB transfer boundary.
  const input='a'.repeat(16383)+'中\n'+ 'b'.repeat(100);
  const result=await invokeWoctlUI({...base,mode:'stream',argvJSON:'["cat"]',configJSON:config,stdin:input,
    configStore:{load(){throw Error('storage read');},save(){throw Error('storage write');}},onStdout:bytes=>chunks.push(bytes)},{loadRemote});
  assert.deepEqual(result,{exitCode:0});assert.equal(calls.length,0);assert.equal(chunks.length,2);
  assert.deepEqual(Buffer.concat(chunks),Buffer.from(input));
  await assert.rejects(()=>invokeWoctlUI({...base,mode:'stream',argvJSON:'["cat"]',stdin:'x'.repeat((1<<20)+1),onStdout:()=>{}},{loadRemote}),/stdin/);
});

test('remote UI caller can cancel active invocation; failed or retired run cannot replay POST',async()=>{
  let called=0,release,admitted;
  const ready=new Promise(resolve=>{admitted=resolve;});
  const loadRemote=(wasm,options)=>loadWoodCliRemote(wasm,{...options,fetchImpl:async()=>{
    called++;if(called===1){admitted();return new Promise(resolve=>{release=resolve;});}
    return new Response('{"fresh":true}');
  }});
  const controller=new AbortController(),request={...base,mode:'remote',argvJSON:call,configJSON:config};
  const waiting=invokeWoctlUI({...request,signal:controller.signal},{loadRemote});
  await ready;controller.abort();
  assert.deepEqual(await waiting,{abiError:'cancelled'});
  assert.equal(success(await invokeWoctlUI(request,{loadRemote})),'{"fresh":true}\n');
  release(new Response('{"late":true}'));await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(called,2);
  assert.deepEqual(await invokeWoctlUI({...request,signal:controller.signal},{loadRemote}),{abiError:'cancelled'});
  assert.equal(called,2);
});
