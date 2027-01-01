// End-to-end per-query host API; do not compare directly with guest-internal
// kernel batches. No grammar parser in this host.
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {performance} from "node:perf_hooks";
import {gzipSync} from "node:zlib";
import {loadPegQuery} from "../../examples/peg-query-browser/host.mjs";

const wasmPath=process.env.PEG_QUERY_WASM,corpusPath=process.env.PEG_QUERY_CORPUS;
assert(wasmPath&&corpusPath);
const bytes=await readFile(wasmPath),corpusBytes=await readFile(corpusPath);
const sha=x=>createHash("sha256").update(x).digest("hex");
const corpus=JSON.parse(corpusBytes);
assert.equal(corpus.peggy,"5.1.1");assert.equal(corpus.cases.length,676);
const all=corpus.cases.map(c=>({...c,text:new Uint16Array(c.units),startName:c.start===0?undefined:c.start===1?"nested":c.start===2?"empty":"start"}));
assert.equal(all.filter(c=>c.accepted).length,198);
const groups=[all,all.filter(c=>c.accepted),all.filter(c=>!c.accepted)];
function checksum(value){
  switch(value.kind){
    case "text": return 11+value.units.length+value.units.reduce((a,b)=>a+b,0);
    case "list": return 17+value.items.length+value.items.reduce((a,b)=>a+checksum(b),0);
    case "null": return 23;
    case "undefined": return 29;
    default: throw Error("unexpected capture kind");
  }
}
const totals=groups.map(g=>g.reduce((sum,c)=>sum+(c.accepted?checksum(c.value):31),0));
const beforeLoad=performance.now();
const q=await loadPegQuery(bytes);
const instantiateNs=Math.round((performance.now()-beforeLoad)*1e6);
for(const c of all){
  const actual=q.query(c.text,{start:c.startName});
  assert.deepEqual(actual,c.accepted?{kind:"accepted",value:c.value}:{kind:"rejected"});
}
assert.equal(q.stats().liveAllocations,0);
assert.equal(q.stats().allocations,q.stats().frees);
const beforeTiming=q.stats();
const samples=[];
function run(rounds,g){
  let sum=0;
  const before=performance.now();
  for(let r=0;r<rounds;r++)for(const c of groups[g]){
    const value=q.query(c.text,{start:c.startName});
    if(value.kind!==(c.accepted?"accepted":"rejected"))throw Error("timed result admission mismatch");
    sum+=c.accepted?checksum(value.value):31;
  }
  const ns=Math.round((performance.now()-before)*1e6);
  assert.equal(sum,totals[g]*rounds);
  return ns;
}
for(let g=0;g<groups.length;g++){
  let rounds=1;
  while(rounds<65536){const a=run(rounds,g),b=run(rounds,g);if(a>=150e6&&b>=150e6)break;rounds*=2;}
  for(let i=0;i<2;i++)run(rounds,g);
  for(let i=0;i<7;i++){
    const b=q.stats();const elapsedNs=run(rounds,g),a=q.stats();
    const queries=rounds*groups[g].length;
    assert.equal(a.queries-b.queries,queries);
    assert.equal(a.allocations-b.allocations,queries*4);
    assert.equal(a.frees-b.frees,queries*4);
    assert.equal(a.liveAllocations,0);
    samples.push({group:g,rounds,queries,elapsedNs,inputBytes:a.inputBytes-b.inputBytes,outputBytes:a.outputBytes-b.outputBytes});
  }
}
const after=q.stats();assert.equal(after.liveAllocations,0);assert.equal(after.allocations,after.frees);
const summary={};
for(const [g,name] of ["mixed","accepted_only","rejected_only"].entries()){
  const subset=samples.filter(s=>s.group===g);
  const ns=subset.map(s=>s.elapsedNs/s.queries).sort((a,b)=>a-b);
  summary[name]={n:ns.length,ns_per_query_p50:ns[3],ns_per_query_p95_nearest_rank:ns[6],ns_per_query_min:ns[0],ns_per_query_max:ns[6],
    queries_per_second_at_p50:1e9/ns[3],mean_input_bytes_per_query:subset.reduce((n,s)=>n+s.inputBytes,0)/subset.reduce((n,s)=>n+s.queries,0),
    mean_output_bytes_per_query:subset.reduce((n,s)=>n+s.outputBytes,0)/subset.reduce((n,s)=>n+s.queries,0)};
}
console.log(JSON.stringify({scope:"one-query Blood capture + deterministic tagged JSON via explicit wasm ABI; allocation/copy/free and JS decode/checksum included",runtime:process.versions,
  wasm_sha256:sha(bytes),wasm_bytes:bytes.length,wasm_gzip_bytes:gzipSync(bytes).length,corpus_sha256:sha(corpusBytes),
  host_source_sha256:sha(await readFile(new URL("../../examples/peg-query-browser/host.mjs",import.meta.url))),
  guest_source_sha256:sha(await readFile(new URL("../../examples/peg-query-browser/query.blood",import.meta.url))),
  class_generated_source_sha256:sha(await readFile(new URL("../../examples/peg-class-generated/generated.blood",import.meta.url))),
  counts:groups.map(g=>g.length),checksum_per_round:totals,exact_preflight:true,instantiateNs,
  beforeTiming,afterTiming:after,samples,summary,memoryUsage:process.memoryUsage(),maxRssKiB:process.resourceUsage?.().maxRSS??null},null,2));
