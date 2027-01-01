import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {loadPegQuery} from "./host.mjs";

const path=process.env.PEG_QUERY_WASM;
if(!path)throw Error("PEG_QUERY_WASM must point to actual compiled guest");
const bytes=await readFile(path);
const module=new WebAssembly.Module(bytes);
const text=units=>({kind:"text",units});
const list=items=>({kind:"list",items});
const accepted=value=>({kind:"accepted",value});
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const corpusPath=process.env.PEG_QUERY_CORPUS;

test("actual query ABI preserves capture trees, UTF16 and all official class fixture cases",async()=>{
  assert.deepEqual(WebAssembly.Module.imports(module),[]);
  const q=await loadPegQuery(module);
  assert.deepEqual(q.query("seq:ab"),accepted(list([text(units("seq:")),text([97]),text([98])])));
  assert.deepEqual(q.query("utf:"+String.fromCharCode(0xd800)+"x"),accepted(list([text(units("utf:")),text([0xd800]),text([120])])));
  assert.deepEqual(q.query(new Uint16Array([...units("utftext:"),0xdc00,120])),accepted(list([text(units("utftext:")),text([0xdc00,120])])));
  assert.deepEqual(q.query(""),{kind:"rejected"});
  assert.deepEqual(q.query("",{start:"empty"}),accepted({kind:"undefined"}));
  assert.deepEqual(q.query("optional:"),accepted(list([text(units("optional:")),{kind:"null"}])));
  assert.deepEqual(q.query("x",{start:"nested"}),accepted(text([120])));
  if(!corpusPath)throw Error("PEG_QUERY_CORPUS must point to independently verified class corpus");
  const corpus=JSON.parse(await readFile(corpusPath,"utf8"));
  assert.equal(corpus.cases.length,676);
  for(const c of corpus.cases){
    const options={start:c.start===0?undefined:c.start===1?"nested":c.start===2?"empty":"start"};
    assert.deepEqual(q.query(new Uint16Array(c.units),options),c.accepted?accepted(c.value):{kind:"rejected"});
  }
  assert.equal(q.stats().liveAllocations,0);
  assert.equal(q.stats().allocations,q.stats().frees);
});

test("resource errors, output overflow, normal cleanup and no implicit replay",async()=>{
  const q=await loadPegQuery(module);
  assert.deepEqual(q.query("seq:ab",{limits:{maxSteps:0}}),{kind:"error",error:"step-limit"});
  assert.deepEqual(q.query("seq:ab",{limits:{maxDepth:0}}),{kind:"error",error:"depth-limit"});
  assert.deepEqual(q.query("seq:ab",{limits:{maxInputUnits:1}}),{kind:"error",error:"input-limit"});
  assert.deepEqual(q.query("seq:ab",{limits:{maxSteps:1000001}}),{kind:"error",error:"invalid-limits"});
  assert.deepEqual(q.query("x",{start:"unknown"}),{kind:"error",error:"invalid-start-rule"});
  assert.deepEqual(q.query("x",{start:""}),{kind:"error",error:"invalid-start-rule"});
  const before=q.stats();
  assert.deepEqual(q.query("seq:ab",{outputCapacity:5}),{abiError:"output-limit"});
  assert.equal(q.stats().queries,before.queries+1);
  assert.equal(q.stats().outputBytes,before.outputBytes);
  assert.deepEqual(q.query("seq:ab",{outputCapacity:0}),{abiError:"output-limit"});
  assert.deepEqual(q.query("seq:ab"),accepted(list([text(units("seq:")),text([97]),text([98])])));
  assert.throws(()=>q.query("x",{outputCapacity:1048577}),RangeError);
  assert.throws(()=>q.query("x",{limits:{maxSteps:-1}}),RangeError);
  assert.throws(()=>q.query(new Uint16Array(1048577)),RangeError);
  for(let i=0;i<80;i++)assert.deepEqual(q.query("x",{start:"nested"}),accepted(text([120])));
  const warm=q.stats().memoryBytes;
  for(let i=0;i<80;i++)assert.deepEqual(q.query("x",{start:"nested"}),accepted(text([120])));
  const after=q.stats();
  assert.equal(after.liveAllocations,0);
  assert.equal(after.allocations,after.frees);
  assert.equal(after.memoryBytes,warm);
  assert.equal(after.discarded,false);
  // Over 2 MiB of raw input forces memory growth on the compiled module.
  // Subsequent queries use fresh memory views and still release all buffers.
  const large=new Uint16Array(1048576);
  large.fill(122);
  const previousMemory=after.memoryBytes;
  assert.deepEqual(q.query(large),{kind:"rejected"});
  assert.ok(q.stats().memoryBytes>previousMemory);
  assert.deepEqual(q.query("x",{start:"nested"}),accepted(text([120])));
  assert.equal(q.stats().liveAllocations,0);
  assert.equal(q.stats().allocations,q.stats().frees);
});

test("raw guest malformed UTF16 byte length and start flag clear caller length",async()=>{
  const {exports:e}=await WebAssembly.instantiate(module,{});
  e.__wasm_call_ctors?.();
  const buffers=[];
  function alloc(n){let p=e.blood_alloc(n,16)>>>0;assert(p);buffers.push([p,n]);return p;}
  try{
    const text=alloc(4), start=alloc(4), out=alloc(128), length=alloc(4);
    function run(textLen,startLen,flag){
      new DataView(e.memory.buffer).setUint32(length,0xfefefefe,true);
      const status=e.wood_peg_query_run(text,textLen,start,startLen,flag,1000000,256,1048576,out,128,length);
      assert.equal(status,-1);
      assert.equal(new DataView(e.memory.buffer).getUint32(length,true),0);
    }
    run(1,0,0);run(2,1,1);run(2,2,0);run(2,0,2);
    // Pass actually allocated oversized slices, never forge pointers.
    const tooLargeInput=alloc(2097154),tooLargeStart=alloc(8194),tooLargeOut=alloc(1048577);
    function invalid(ptr,n,s,sn,flag,o,on){
      new DataView(e.memory.buffer).setUint32(length,0xffffffff,true);
      assert.equal(e.wood_peg_query_run(ptr,n,s,sn,flag,1000000,256,1048576,o,on,length),-1);
      assert.equal(new DataView(e.memory.buffer).getUint32(length,true),0);
    }
    invalid(tooLargeInput,2097154,start,0,0,out,128);
    invalid(text,0,tooLargeStart,8194,1,out,128);
    invalid(text,0,start,0,0,tooLargeOut,1048577);
  }finally{for(const [p,n] of buffers.reverse())e.blood_free(p,n);}
});
