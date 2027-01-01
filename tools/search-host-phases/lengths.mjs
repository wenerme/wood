// Deterministic expected byte receipt, no compiler, parser or timing.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
const corpusFile=new URL("../peg-wode-bench/search-grammar-corpus.json",import.meta.url);
export const corpusSha="aea817a131e2f0238ad82abd78f9b1002123f6e2867410bf310e7f8c023130a2";
export const controls=[3,1256,1261];
export const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
export function readCorpus(){
  const raw=readFileSync(corpusFile);
  assert.equal(sha(raw),corpusSha);
  return JSON.parse(raw);
}
export const expectedBytes=c=>new TextEncoder().encode(JSON.stringify({kind:"accepted",value:c.value}));
export function makeLengths(corpus){
  assert.equal(corpus.baseCount,1256);assert.equal(corpus.cases.length,1274);
  assert.equal(corpus.allowedStarts[0],"Main");
  const rows=corpus.cases.flatMap((c,index)=>{
    if(c.start!==0)return [];
    assert(c.accepted);
    const bytes=expectedBytes(c);
    assert(bytes.length<=65536);
    return [{index,input_utf16_bytes:c.units.length*2,output_json_bytes:bytes.length,output_sha256:sha(bytes)}];
  });
  const baseline=rows.filter(c=>c.index<1256),realistic=rows.filter(c=>c.index>=1256);
  const goldenSet=new Set(corpus.upstreamGoldens.indices),goldens=rows.filter(c=>goldenSet.has(c.index));
  assert.deepEqual([rows.length,baseline.length,goldens.length,realistic.length],[512,506,75,6]);
  function stats(values){
    const lengths=values.map(c=>c.output_json_bytes).sort((a,b)=>a-b);
    const sum=(key)=>values.reduce((a,c)=>a+c[key],0);
    const input=sum("input_utf16_bytes"),output=sum("output_json_bytes");
    return {count:values.length,input_utf16_bytes:input,output_json_bytes:output,
      aggregate_output_input_ratio:output/input,min_output_bytes:lengths[0],
      median_output_bytes:(lengths[Math.floor((lengths.length-1)/2)]+lengths[Math.floor(lengths.length/2)])/2,
      max_output_bytes:lengths.at(-1),output_above_4096:values.filter(c=>c.output_json_bytes>4096).length,
      zero_input_cases:values.filter(c=>c.input_utf16_bytes===0).length};
  }
  const groups=Object.fromEntries([["main_all",rows],["main_base",baseline],["upstream_goldens",goldens],["realistic_main",realistic]].map(([k,v])=>[k,stats(v)]));
  // Independent prior actual benchmark preflight executed all512 exact once
  // plus every group's checksum once: all+base+goldens+realistic = 2*all+goldens.
  const expectedPreflight={queries:rows.length*3+goldens.length,
    inputBytes:3*groups.main_all.input_utf16_bytes+groups.upstream_goldens.input_utf16_bytes,
    outputBytes:3*groups.main_all.output_json_bytes+groups.upstream_goldens.output_json_bytes};
  assert.deepEqual(expectedPreflight,{queries:1611,inputBytes:36772,outputBytes:849734});
  return {schema_version:1,scope:"expected tagged ASCII JSON lengths, not timings or actual per-case guest observation",
    corpus_sha256:corpusSha,expected_independent_preflight_totals:expectedPreflight,
    groups,controls:controls.map(i=>rows.find(c=>c.index===i)),cases:rows};
}
if(import.meta.main||process.argv[1]&&new URL("file://"+process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(makeLengths(readCorpus()),null,2));
