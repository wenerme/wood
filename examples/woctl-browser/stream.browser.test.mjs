import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
test('Chromium observes Blood stdout before EOF, backpressure and cancellation',{timeout:60000},async()=>{
  const files=new Map([
    ['/stream-host.mjs',[new URL('./stream-host.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/stream-gate.mjs',[new URL('./stream-gate.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/woctl.wasm',[new URL('../../target/woctl-browser.wasm',import.meta.url),'application/wasm']],
  ]);
  const server=createServer(async(req,res)=>{
    if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end('<!doctype html><title>Wood streaming test</title>');return;}
    const item=files.get(req.url);if(!item){res.writeHead(404).end();return;}
    try{res.writeHead(200,{'Content-Type':item[1]}).end(await readFile(item[0]));}catch{res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  let browser;
  try{
    browser=await chromium.launch({headless:true});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    const actual=await page.evaluate(async()=>{
      const {verifyStreamGate}=await import('/stream-gate.mjs');const response=await fetch('/woctl.wasm');if(!response.ok)throw new Error('WASM fetch failed');
      const bytes=await response.arrayBuffer();let timer;
      try{return await Promise.race([verifyStreamGate(bytes),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Streaming gate timed out')),10000);})]);}finally{clearTimeout(timer);}
    });
    assert.deepEqual(actual,{preEofA:16384,consumerStalledPulls:1,sourcePulls:3,outputChunks:2,cancelledSourceCalls:1,staleOutput:0,blockedPulls:1,blockedOutputs:1,freshOutputBytes:9});assert.deepEqual(errors,[]);
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
});
