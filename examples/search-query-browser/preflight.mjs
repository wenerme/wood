// Shared browser and Node/Bun test, no parser or normalized AST reconstruction.
import {loadPegQuery} from "../peg-query-browser/host.mjs";
import {loadPegQueryWorkspace} from "../peg-query-browser/workspace.mjs";

export const OUTPUT_BYTES=65536;
export const CORPUS_SHA256="aea817a131e2f0238ad82abd78f9b1002123f6e2867410bf310e7f8c023130a2";
const expect=(actual,want,label)=>{
  if(JSON.stringify(actual)!==JSON.stringify(want))throw Error(label+": actual="+JSON.stringify(actual).slice(0,512)+" expected="+JSON.stringify(want).slice(0,512));
};
export function mainCases(corpus){
  expect(corpus.peggy,"5.1.1","Peggy pin");
  expect(corpus.baseCount,1256,"base corpus count");
  expect(corpus.cases.length,1274,"extended count");
  expect(corpus.allowedStarts[0],"Main","permitted start");
  const baseline=corpus.cases.slice(0,corpus.baseCount).filter(c=>c.start===0);
  const realistic=corpus.cases.slice(corpus.baseCount).filter(c=>c.benchmarkGroup==="realistic_main");
  expect(baseline.length,506,"base Main count");
  expect(realistic.length,6,"realistic Main count");
  expect(corpus.upstreamGoldens.indices.length,75,"independent Wode golden count");
  if(!corpus.upstreamGoldens.indices.every(i=>corpus.cases[i]?.start===0&&corpus.cases[i]?.accepted))throw Error("invalid golden selection");
  const cases=[...baseline,...realistic];
  if(!cases.every(c=>c.start===0&&c.accepted))throw Error("Main corpus must be accepted");
  return cases;
}
export async function preflight(wasm,corpus){
  const cases=mainCases(corpus);
  const module=wasm instanceof WebAssembly.Module?wasm:new WebAssembly.Module(wasm);
  expect(WebAssembly.Module.imports(module),[],"freestanding imports");
  const fresh=await loadPegQuery(module);
  const reused=await loadPegQueryWorkspace(module,{inputUnits:65536,startUnits:4096,outputBytes:OUTPUT_BYTES});
  const options={outputCapacity:OUTPUT_BYTES};
  for(const guest of [fresh,reused]){
    for(const [i,c] of cases.entries()){
      const input=new Uint16Array(c.units);
      expect(guest.query(input,options),{kind:"accepted",value:c.value},"Main corpus "+i);
    }
    // Explicit Main and implicit Main are identical; non-Main never parses.
    expect(guest.query("a",{...options,start:"Main"}),guest.query("a",options),"explicit Main");
    expect(guest.query("a",{...options,start:"number"}),{kind:"error",error:"invalid-start-rule"},"private start");
    expect(guest.query("a",{...options,start:""}),{kind:"error",error:"invalid-start-rule"},"empty start");
    for(const [limits,error] of [
      [{maxSteps:0},"step-limit"],[{maxDepth:0},"depth-limit"],
      [{maxInputUnits:0},"input-limit"],[{maxSteps:1000001},"invalid-limits"],
    ])expect(guest.query("a",{...options,limits}),{kind:"error",error},"typed "+error);
    let before=guest.stats();
    expect(guest.query("a",{outputCapacity:1}),{abiError:"output-limit"},"overflow");
    expect(guest.stats().queries,before.queries+1,"no replay");
    expect(guest.stats().outputBytes,before.outputBytes,"no partial result");
    expect(guest.query(new Uint16Array([0xd800]),options),{kind:"accepted",value:cases.find(c=>c.units.length===1&&c.units[0]===0xd800)?.value},"lone surrogate");
    // These exact types and bits are covered by the independent corpus;
    // check the large realistic query still works after overflow.
    const large=cases.findLast(c=>JSON.stringify(c.value).length>4096);
    if(!large)throw Error("expected realistic large output fixture");
    expect(guest.query(new Uint16Array(large.units),options),{kind:"accepted",value:large.value},"large recovery");
  }
  const freshStats=fresh.stats();
  expect(freshStats.liveAllocations,0,"fresh cleanup");
  expect(freshStats.allocations,freshStats.frees,"fresh exact free count");
  expect(fresh.query("a",{outputCapacity:65537}),{abiError:"invalid-request"},"guest 64KiB output bound");
  reused.close();
  const reusedStats=reused.stats();
  expect(reusedStats.liveAllocations,0,"workspace cleanup");
  expect(reusedStats.allocations,reusedStats.frees,"workspace exact free count");
  expect(reusedStats.state,"closed","closed state");
  return {cases:cases.length,mainBase:506,realistic:6,goldens:75,fresh:fresh.stats(),reused:reusedStats};
}
