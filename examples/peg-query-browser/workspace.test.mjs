import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {loadPegQuery} from "./host.mjs";
import {loadPegQueryWorkspace} from "./workspace.mjs";

assert(process.env.PEG_QUERY_WASM&&process.env.PEG_QUERY_CORPUS);
const module=new WebAssembly.Module(await readFile(process.env.PEG_QUERY_WASM));
const corpus=JSON.parse(await readFile(process.env.PEG_QUERY_CORPUS,"utf8"));
const starts=[undefined,"nested","empty","start"];
test("workspace matches all independently verified tagged results and fresh API",async()=>{
  assert.equal(corpus.cases.length,676);
  const fresh=await loadPegQuery(module);
  const q=await loadPegQueryWorkspace(module,{inputUnits:128,startUnits:32,outputBytes:4096});
  try {
    assert.equal(q.stats().liveAllocations,4);
    assert.equal(q.stats().reservedBytes,128*2+32*2+4096+4);
    for(const c of corpus.cases){
      const input=new Uint16Array(c.units), options={start:starts[c.start]};
      const expected=c.accepted?{kind:"accepted",value:c.value}:{kind:"rejected"};
      assert.deepEqual(q.query(input,options),expected);
      assert.deepEqual(fresh.query(input,options),expected);
    }
    for(const options of [{limits:{maxSteps:0}},{limits:{maxDepth:0}},{limits:{maxInputUnits:1}},
         {limits:{maxSteps:1000001}},{start:"unknown"},{start:""},{outputCapacity:0},{outputCapacity:5}]){
      assert.deepEqual(q.query("seq:ab",options),fresh.query("seq:ab",options));
    }
    assert.equal(q.stats().queries,684);
    assert.equal(q.stats().allocations,4);assert.equal(q.stats().frees,0);
    assert.equal(q.stats().inputBytes,fresh.stats().inputBytes);
    assert.equal(q.stats().outputBytes,fresh.stats().outputBytes);
  }finally{q.close();}
  assert.equal(q.stats().state,"closed");assert.equal(q.stats().liveAllocations,0);
  assert.equal(q.stats().allocations,q.stats().frees);assert.equal(q.stats().reservedBytes,0);
  q.close();assert.equal(q.stats().frees,4);
  assert.throws(()=>q.query("x"),/closed/);
});
test("fixed capacity admission before execution, no replay or reentrancy",async()=>{
  await assert.rejects(loadPegQueryWorkspace(module,{inputUnits:1048577}),RangeError);
  const q=await loadPegQueryWorkspace(module,{inputUnits:8,startUnits:8,outputBytes:128});
  try{
    const b=q.stats();
    for(const [input,options] of [["123456789",{}],["x",{start:"123456789"}],["x",{outputCapacity:129}],
      ["x",{limits:{maxSteps:-1}}],[null,{}]]){
      assert.throws(()=>q.query(input,options));
    }
    assert.throws(()=>q.query("x",{limits:{get maxSteps(){q.close();return 100;}}}),/busy/);
    assert.throws(()=>q.query("x",{limits:{get maxSteps(){q.query("x");return 100;}}}),/busy/);
    assert.deepEqual(q.stats(),b);
    assert.deepEqual(q.query("seq:ab",{outputCapacity:1}),{abiError:"output-limit"});
    assert.equal(q.stats().queries,b.queries+1);
    assert.equal(q.stats().outputBytes,b.outputBytes);
    assert.equal(q.query("x",{start:"nested"}).kind,"accepted");
    assert.equal(q.stats().queries,b.queries+2);
    assert.equal(q.stats().allocations,4);
  }finally{q.close();}
});
test("large fixed buffers, guest memory growth, isolation and plateau",async()=>{
  const q=await loadPegQueryWorkspace(module,{inputUnits:1048576,startUnits:4096,outputBytes:4096});
  const other=await loadPegQueryWorkspace(module,{inputUnits:0,startUnits:8,outputBytes:64});
  try{
    const before=q.stats(),input=new Uint16Array(1048576).fill(122);
    assert.deepEqual(q.query(input),{kind:"rejected"});
    assert.ok(q.stats().memoryBytes>before.memoryBytes);
    assert.deepEqual(q.query("x",{start:"nested"}),{kind:"accepted",value:{kind:"text",units:[120]}});
    const warm=q.stats();
    for(let i=0;i<256;i++)assert.equal(q.query("x",{start:"nested"}).kind,"accepted");
    assert.equal(q.stats().memoryBytes,warm.memoryBytes);
    assert.equal(q.stats().allocations,4);
    assert.throws(()=>other.query("x"),RangeError);
    assert.deepEqual(other.query("",{start:"empty"}),{kind:"accepted",value:{kind:"undefined"}});
    other.close();
    assert.equal(q.query("x",{start:"nested"}).kind,"accepted");
  }finally{other.close();q.close();}
  assert.equal(q.stats().liveAllocations,0);
});
