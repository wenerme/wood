import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {performance} from "node:perf_hooks";
import {loadPegQuery} from "../../examples/peg-query-browser/host.mjs";
import {loadPegQueryWorkspace} from "../../examples/peg-query-browser/workspace.mjs";
const sha=x=>createHash("sha256").update(x).digest("hex");
const bytes=await readFile(process.env.PEG_QUERY_WASM), data=await readFile(process.env.PEG_QUERY_CORPUS);
const module=new WebAssembly.Module(bytes), corpus=JSON.parse(data);
assert.equal(corpus.cases.length,676);
const starts=[undefined,"nested","empty","start"];
const all=corpus.cases.map(c=>({...c,input:new Uint16Array(c.units),options:{start:starts[c.start]}}));
const groups={mixed:all,accepted:all.filter(c=>c.accepted),rejected:all.filter(c=>!c.accepted)};
function checksum(v){switch(v.kind){
  case "text":return 11+v.units.length+v.units.reduce((a,b)=>a+b,0);
  case "list":return 17+v.items.length+v.items.reduce((a,b)=>a+checksum(b),0);
  case "null":return 23;
  case "undefined":return 29;
  default:throw Error("unexpected capture kind");
}}
const totals=Object.fromEntries(Object.entries(groups).map(([key,cases])=>[key,cases.reduce((n,c)=>n+(c.accepted?checksum(c.value):31),0)]));
const modes={fresh:await loadPegQuery(module),workspace:await loadPegQueryWorkspace(module,{inputUnits:128,startUnits:32,outputBytes:4096})};
for(const q of Object.values(modes))for(const c of all)assert.deepEqual(q.query(c.input,c.options),c.accepted?{kind:"accepted",value:c.value}:{kind:"rejected"});
const statsBefore=Object.fromEntries(Object.entries(modes).map(([k,q])=>[k,q.stats()]));
function run(mode,group,rounds){
  const q=modes[mode], cases=groups[group], before=q.stats();
  let sum=0;
  const start=performance.now();
  for(let r=0;r<rounds;r++)for(const c of cases){
    const v=q.query(c.input,c.options);
    assert.equal(v.kind,c.accepted?"accepted":"rejected");
    sum+=c.accepted?checksum(v.value):31;
  }
  const elapsedNs=Math.round((performance.now()-start)*1e6);
  const after=q.stats(), queries=rounds*cases.length;
  assert.equal(sum,totals[group]*rounds);
  assert.equal(after.queries-before.queries,queries);
  assert.equal(after.allocations-before.allocations,mode==="fresh"?queries*4:0);
  assert.equal(after.frees-before.frees,mode==="fresh"?queries*4:0);
  return {mode,group,rounds,queries,elapsedNs,inputBytes:after.inputBytes-before.inputBytes,outputBytes:after.outputBytes-before.outputBytes};
}
const reverse=process.argv.includes("--reverse");
const order=reverse?["workspace","fresh"]:["fresh","workspace"];
const groupOrder=reverse?["rejected","accepted","mixed"]:["mixed","accepted","rejected"];
const samples=[];
try{
  for(const group of groupOrder){
    let rounds=1;
    while(rounds<65536){
      const probes=order.map(mode=>run(mode,group,rounds));
      if(probes.every(p=>p.elapsedNs>=100e6))break;
      rounds*=2;
    }
    for(let i=0;i<2;i++)for(const mode of (i%2?[...order].reverse():order))run(mode,group,rounds);
    for(let i=0;i<7;i++)for(const mode of (i%2?[...order].reverse():order))samples.push({pair:i,...run(mode,group,rounds)});
  }
}finally{modes.workspace.close();}
const statsAfter=Object.fromEntries(Object.entries(modes).map(([k,q])=>[k,q.stats()]));
assert.equal(statsAfter.workspace.liveAllocations,0);assert.equal(statsAfter.workspace.allocations,4);assert.equal(statsAfter.workspace.frees,4);
assert.equal(statsAfter.fresh.liveAllocations,0);
const summary={};
for(const group of Object.keys(groups)){
  summary[group]={};
  for(const mode of order){
    const ns=samples.filter(s=>s.group===group&&s.mode===mode).map(s=>s.elapsedNs/s.queries).sort((a,b)=>a-b);
    summary[group][mode]={p50:ns[3],p95:ns[6],min:ns[0],max:ns[6],qps:1e9/ns[3]};
  }
  summary[group].median_p50_ratio_fresh_over_workspace=summary[group].fresh.p50/summary[group].workspace.p50;
}
console.log(JSON.stringify({scope:"full one-query ABI incl raw UTF16 transfer, capture encoding, copied output, JSON decoding and checksum",runtime:process.versions,
  wasm_sha256:sha(bytes),corpus_sha256:sha(data),fresh_source_sha256:sha(await readFile(new URL("../../examples/peg-query-browser/host.mjs",import.meta.url))),
  workspace_source_sha256:sha(await readFile(new URL("../../examples/peg-query-browser/workspace.mjs",import.meta.url))),
  order,groupOrder,counts:Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,g.length])),totals,statsBefore,statsAfter,samples,summary,
  memoryUsage:process.memoryUsage(),maxRssKiB:process.resourceUsage?.().maxRSS??null},null,2));
