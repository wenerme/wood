import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';

test('Chromium Fetch drives actual Blood remote CLI, dynamic discovery, no retry/redirect and cancellation',{timeout:60000},async()=>{
  const path=new Map([
    ['/remote-host.mjs',[new URL('./remote-host.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/woctl.wasm',[new URL('../../target/woctl-browser.wasm',import.meta.url),'application/wasm']],
  ]);
  const first='dynamic_'+randomUUID().replaceAll('-',''),second='dynamic_'+randomUUID().replaceAll('-','');
  let method=first,trap=0,posts=[],gets=0,slowAdmission;
  const slowSeen=new Promise(resolve=>{slowAdmission=resolve;});
  const server=createServer(async(req,res)=>{
    if(req.url==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><title>Wood remote Fetch</title>');return;}
    if(req.url==='/trap'){trap++;res.writeHead(200).end('trap');return;}
    if(req.url==='/service/fixture/schema'&&req.method==='GET'){
      gets++;res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({tools:{[method]:{inputSchema:{type:'object'}}}}));return;
    }
    if(req.url==='/service/fixture/call'&&req.method==='POST'){
      let bytes=0;const chunks=[];
      try{
        for await(const part of req){bytes+=part.length;if(bytes>65536){res.writeHead(413).end();return;}chunks.push(part);}
        const raw=Buffer.concat(chunks).toString('utf8');const body=JSON.parse(raw);posts.push(body.toolName);
        if(body.toolName===second){
          assert.equal(raw,'{"toolName":"'+second+'","input":{"n":9007199254740993,"text":"雪😀"}}');
        }
        if(body.toolName==='redirect'){res.writeHead(302,{location:'/trap'}).end();return;}
        if(body.toolName==='oversize'){res.writeHead(200,{'content-type':'application/json'}).end('{"value":"'+ 'x'.repeat(128)+'"}');return;}
        if(body.toolName==='slow'){
          res.writeHead(200,{'content-type':'application/json'});res.flushHeaders();slowAdmission();return;
        }
        if(body.toolName!==method){res.writeHead(404).end();return;}
        if(method===first)method=second;
        res.writeHead(200,{'content-type':'application/json'}).end('{"n":9007199254740993}');return;
      }catch{if(!res.headersSent)res.writeHead(400);res.end();return;}
    }
    const file=path.get(req.url);if(!file){res.writeHead(404).end();return;}
    try{res.writeHead(200,{'content-type':file[1]}).end(await readFile(file[0]));}catch{res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  let browser;
  try{
    browser=await chromium.launch({headless:true});
    const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    const endpoint='http://127.0.0.1:'+server.address().port;
    await page.goto(endpoint+'/');
    const actual=await page.evaluate(async({endpoint,first,second})=>{
      const {loadWoodCliRemote}=await import('/remote-host.mjs');
      const response=await fetch('/woctl.wasm');if(!response.ok)throw new Error('WASM fetch failed');
      const wasm=await response.arrayBuffer();
      const config={current_context:'remote',defaults:[],profiles:[{name:'remote',entries:[
        {key:'backend',value:'remote'},{key:'remote_url',value:endpoint},{key:'remote_service',value:'fixture'},
      ]}]};
      const remote=await loadWoodCliRemote(wasm,{endpoint,timeoutMs:10000});
      const limited=await loadWoodCliRemote(wasm,{endpoint,maxResponseBytes:64,timeoutMs:10000});
      const text=v=>new TextDecoder('utf-8',{fatal:true}).decode(v);
      const summarize=r=>({exitCode:r.exitCode,abiError:r.abiError,transportError:r.transportError,
        stdout:r.stdout===undefined?undefined:text(r.stdout),stderr:r.stderr===undefined?undefined:text(r.stderr)});
      const call=name=>['service','call','fixture',name,'--input','{}'];
      const describe=async()=>JSON.parse(text((await remote.run(['service','describe','fixture'],{config})).stdout)).operations[0].name;
      const before=await describe(),one=summarize(await remote.run(call(first),{config}));
      const after=await describe();
      const stdinCall=['service','call','fixture',second,'--input','-'];
      const badStdin=summarize(await remote.run(stdinCall,{config,stdin:new Uint8Array([255])}));
      const two=summarize(await remote.run(stdinCall,{config,stdin:new TextEncoder().encode('{"n":9007199254740993,"text":"雪😀"}\n')}));
      const redirect=summarize(await remote.run(call('redirect'),{config}));
      const oversize=summarize(await limited.run(call('oversize'),{config}));
      window.beginSlow=()=>{window.abortSlow=new AbortController();return remote.run(call('slow'),{config,signal:window.abortSlow.signal}).then(summarize);};
      return {before,after,one,two,badStdin,redirect,oversize};
    },{endpoint,first,second});
    assert.equal(actual.before,first);assert.equal(actual.after,second);
    assert.equal(actual.badStdin.abiError,'unsupported-command');
    for(const result of [actual.one,actual.two]){assert.equal(result.exitCode,0);assert.equal(result.stdout,'{"n":9007199254740993}\n');assert.equal(result.stderr,'');}
    assert.equal(actual.redirect.exitCode,1);assert.equal(actual.redirect.transportError,'fetch-failed');assert.equal(trap,0);
    assert.equal(actual.oversize.exitCode,1);assert.equal(actual.oversize.transportError,'response-limit');
    const waiting=page.evaluate(()=>window.beginSlow());void waiting.catch(()=>{});let timer;
    try{await Promise.race([slowSeen,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Slow fixture not admitted')),8000);})]);}
    finally{clearTimeout(timer);}
    await page.evaluate(()=>window.abortSlow.abort());
    const cancelled=await waiting;assert.equal(cancelled.abiError,'cancelled');
    assert.deepEqual(posts,[first,second,'redirect','oversize','slow']);assert.equal(gets,2);assert.equal(trap,0);assert.deepEqual(errors,[]);
  }finally{await browser?.close();server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
