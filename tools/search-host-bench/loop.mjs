// Portable measured loop: same host inputs, output representation, and
// checksum in Node, Bun and a future browser renderer. No file/DOM/IPC work.
import {mainCases,OUTPUT_BYTES} from "../../examples/search-query-browser/preflight.mjs";
import {loadPegQuery} from "../../examples/peg-query-browser/host.mjs";
import {loadPegQueryWorkspace} from "../../examples/peg-query-browser/workspace.mjs";
export const groupNames=["main_all","main_base","upstream_goldens","realistic_main"];
const equal=(a,b,name)=>{
  if(JSON.stringify(a)!==JSON.stringify(b))throw Error(name+": value mismatch");
};
const prepare=c=>({...c,text:String.fromCharCode(...c.units)});
function checksum(v){
  switch(v.kind){
    case "text": {let sum=11+v.units.length;for(const unit of v.units)sum+=unit;return sum;}
    case "list": {let sum=17+v.items.length;for(const item of v.items)sum+=checksum(item);return sum;}
    case "integer":return 37+v.value;
    case "undefined":return 29;
    case "null":return 23;
    default:throw Error("Unknown capture tag "+v.kind);
  }
}
export function prepareGroups(corpus){
  const all=mainCases(corpus).map(prepare);
  const groups=[all,all.slice(0,506),[...corpus.upstreamGoldens.indices].sort((a,b)=>a-b).map(i=>prepare(corpus.cases[i])),all.slice(506)];
  equal(groups.map(g=>g.length),[512,506,75,6],"group counts");
  return groups;
}
const opts={outputCapacity:OUTPUT_BYTES};
export async function createWasmQuery(wasm,mode){
  const module=wasm instanceof WebAssembly.Module?wasm:new WebAssembly.Module(wasm);
  equal(WebAssembly.Module.imports(module),[],"freestanding module");
  const guest=mode==="wasm-fresh"?await loadPegQuery(module):
    mode==="wasm-reused"?await loadPegQueryWorkspace(module,{inputUnits:65536,startUnits:4096,outputBytes:OUTPUT_BYTES}):null;
  if(!guest)throw Error("unknown WASM mode");
  return {query:text=>guest.query(text,opts),stats:()=>guest.stats(),close:()=>guest.close?.()};
}
// No clock is read in preflight. Exact response is checked per input before
// optional timing; the timing loop consumes every full tagged object.
export function runSuite(query,groups,{measure=false,clock=()=>performance.now()}={}){
  const counts=groups.map(g=>g.length);
  const totals=groups.map(g=>g.reduce((sum,c)=>sum+checksum(c.value),0));
  for(const [i,c] of groups[0].entries())equal(query(c.text),{kind:"accepted",value:c.value},"preflight case "+i);
  function run(rounds,g){
    let sum=0;
    for(let r=0;r<rounds;r++)for(const c of groups[g]){
      const result=query(c.text);
      if(result.kind!=="accepted")throw Error("Expected accepted Main result");
      sum+=checksum(result.value);
    }
    if(!Number.isSafeInteger(sum)||sum!==rounds*totals[g])throw Error("Timed checksum mismatch");
    return sum;
  }
  for(let g=0;g<groups.length;g++)run(1,g);
  const samples=[];
  function timed(rounds,g){
    const start=clock();run(rounds,g);
    const elapsed_ns=Math.round((clock()-start)*1e6);
    if(!Number.isSafeInteger(elapsed_ns)||elapsed_ns<=0)throw Error("invalid elapsed time");
    return elapsed_ns;
  }
  if(measure)for(let g=0;g<groups.length;g++){
    let rounds=1;
    while(rounds<65536){const a=timed(rounds,g),b=timed(rounds,g);if(a>=100e6&&b>=100e6)break;rounds*=2;}
    for(let i=0;i<2;i++)timed(rounds,g);
    for(let i=0;i<7;i++)samples.push({group:groupNames[g],rounds,queries:rounds*counts[g],elapsed_ns:timed(rounds,g),sample:i});
  }
  return {exact_preflight:512,groups:groupNames.map((name,i)=>({name,count:counts[i],checksum_per_round:totals[i]})),samples};
}
