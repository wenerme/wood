// Benchmark-only source probe; no clock, compiler or parser reimplementation.
// Raw ABI proof distinguishes exact guest output bytes from semantic parity.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {controls,expectedBytes,makeLengths,readCorpus,sha} from "./lengths.mjs";
const decoder=new TextDecoder("utf-8",{fatal:true});
const CAPACITY=65536;
export async function openReplay(wasm,corpus){
  const module=new WebAssembly.Module(wasm);
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  const {exports:e}=await WebAssembly.instantiate(module,{});
  e.__wasm_call_ctors?.();
  assert.equal(e.wood_peg_query_abi_version(),1);
  const allocations=[];let active=true,generation=0;
  function alloc(size){
    const p=e.blood_alloc(size,16)>>>0;
    assert(p,"allocation failed");allocations.push([p,size]);return p;
  }
  let input,start,out,length;
  try{input=alloc(CAPACITY*2);start=alloc(1);out=alloc(CAPACITY);length=alloc(4);}
  catch(error){active=false;throw error;}
  function ensure(){if(!active)throw Error("phase guest discarded or closed");}
  function bytesAt(n){return new Uint8Array(e.memory.buffer,out,n).slice();}
  // On trap, retire instance rather than invoking further framed exports.
  function raw(c){
    ensure();generation++;
    try {
      assert(c.units.length<=CAPACITY);
      const view=new DataView(e.memory.buffer);
      for(let i=0;i<c.units.length;i++)view.setUint16(input+2*i,c.units[i],true);
      view.setUint32(length,0,true);
      const status=e.wood_peg_query_run(input,c.units.length*2,start,0,0,1000000,256,1048576,out,CAPACITY,length);
      const n=new DataView(e.memory.buffer).getUint32(length,true);
      assert.equal(status,0);assert(n>0&&n<=CAPACITY);
      return bytesAt(n);
    }catch(error){active=false;throw error;}
  }
  function verifyAll(){
    const rows=makeLengths(corpus).cases;
    for(const row of rows){
      const bytes=raw(corpus.cases[row.index]),want=expectedBytes(corpus.cases[row.index]);
      assert.equal(bytes.length,row.output_json_bytes,"byte length case "+row.index);
      assert.equal(sha(bytes),row.output_sha256,"byte SHA case "+row.index);
      assert.deepEqual(bytes,want);
    }
    return rows.length;
  }
  // Replay a fixed actual serialized result already resident in the bounded
  // guest output buffer. no guest call, input copy or encoder in this phase.
  // Loading happens outside any eventual timed interval.
  function prepare(index){
    ensure();assert(controls.includes(index));
    const c=corpus.cases[index],bytes=raw(c);
    assert.deepEqual(bytes,expectedBytes(c));
    const n=bytes.length,epoch=generation;
    const read=()=>{ensure();assert.equal(generation,epoch,"replay fixture was replaced");return JSON.parse(decoder.decode(bytesAt(n)));};
    assert.deepEqual(read(),{kind:"accepted",value:c.value});
    return {index,outputBytes:n,read};
  }
  function close(){
    if(!active)return;
    try{for(const [p,size] of allocations.reverse())e.blood_free(p,size);}
    finally{active=false;}
  }
  return {verifyAll,prepare,close};
}
async function main(){
  const wasm=readFileSync(process.env.SEARCH_QUERY_WASM);
  assert.equal(sha(wasm),process.env.SEARCH_QUERY_WASM_SHA256);
  const corpus=readCorpus(),session=await openReplay(wasm,corpus);
  try{
    const exactGuestBytes=session.verifyAll();
    const replay=controls.map(index=>{
      const phase=session.prepare(index);
      // Don't use a returned replay closure after preparing another fixture:
      // all controls intentionally share one guest output buffer.
      assert.deepEqual(phase.read(),{kind:"accepted",value:corpus.cases[index].value});
      return {index,outputBytes:phase.outputBytes};
    });
    console.log(JSON.stringify({scope:"preflight only; no timing",wasm_sha256:sha(wasm),exactGuestBytes,replay}));
  }finally{session.close();}
}
if(import.meta.main||process.argv[1]&&new URL("file://"+process.argv[1]).href===import.meta.url)
  await main();
