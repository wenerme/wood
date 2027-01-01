import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {preflight,CORPUS_SHA256} from "./preflight.mjs";
const [wasmPath,corpusPath]=[process.env.SEARCH_QUERY_WASM,process.env.SEARCH_QUERY_CORPUS];
assert(wasmPath&&corpusPath,"Supply actual compiled guest and pinned Search corpus");
test("typed Main end-to-end exact result parity and resource lifecycle",async()=>{
  const [wasm,bytes]=await Promise.all([readFile(wasmPath),readFile(corpusPath)]);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),CORPUS_SHA256);
  const result=await preflight(wasm,JSON.parse(bytes));
  assert.equal(result.cases,512);
  console.log(JSON.stringify(result));
});

test("raw ABI status clears output length and enforces fixed output bound",async()=>{
  const {instance:{exports:e}}=await WebAssembly.instantiate(await readFile(wasmPath),{});
  e.__wasm_call_ctors?.();
  const buffers=[];
  function alloc(n){const p=e.blood_alloc(n,16)>>>0;assert(p);buffers.push([p,n]);return p;}
  try{
    const input=alloc(4),start=alloc(8194),output=alloc(65537),len=alloc(4);
    // Every pointer and length is within actually allocated memory.
    for(const [inputLength,startLength,flag,outCapacity,status] of [
      [1,0,0,65536,-1],[2,1,1,65536,-1],[2,2,0,65536,-1],
      [2,0,2,65536,-1],[2,8194,1,65536,-1],[2,0,0,65537,-1],
      [0,0,0,1,-2],
    ]){
      new DataView(e.memory.buffer).setUint32(len,0xffffffff,true);
      assert.equal(e.wood_peg_query_run(input,inputLength,start,startLength,flag,1000000,256,1048576,output,outCapacity,len),status);
      assert.equal(new DataView(e.memory.buffer).getUint32(len,true),0);
    }
    assert.equal(e.wood_peg_query_run(input,0,start,0,0,1000000,256,1048576,output,65536,len),0);
    const n=new DataView(e.memory.buffer).getUint32(len,true);
    assert.deepEqual(JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,output,n))),{kind:"accepted",value:{kind:"list",items:[]}});
  }finally{for(const [p,n] of buffers.reverse())e.blood_free(p,n);}
});
