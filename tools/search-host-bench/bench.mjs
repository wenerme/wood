// CLI orchestration only. No compiler invocation; timing requires --measure.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {arch,platform,cpus,loadavg} from "node:os";
import {createRequire} from "node:module";
import {CORPUS_SHA256} from "../../examples/search-query-browser/preflight.mjs";
import {createWasmQuery,prepareGroups,runSuite} from "./loop.mjs";
const require=createRequire(import.meta.url);
const {createReference,verifyReference,grammarPin,initPin}=require("./reference.cjs");
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const [mode,flag]=process.argv.slice(2);
assert(["peggy","wasm-fresh","wasm-reused"].includes(mode),"mode: peggy|wasm-fresh|wasm-reused");
assert(["--preflight-only","--measure"].includes(flag)&&process.argv.length===4,"explicit phase required");
const measure=flag==="--measure";
const corpusBytes=readFileSync(new URL("../peg-wode-bench/search-grammar-corpus.json",import.meta.url));
assert.equal(sha(corpusBytes),CORPUS_SHA256);
const groups=prepareGroups(JSON.parse(corpusBytes));
// Same pinned fixture on every run, even the WASM-only modes.
verifyReference();
const wasmPath=process.env.SEARCH_QUERY_WASM;
assert(wasmPath,"SEARCH_QUERY_WASM must name actual typed Search guest");
const wasm=readFileSync(wasmPath);
const wasmSha=sha(wasm);
assert.equal(wasmSha,process.env.SEARCH_QUERY_WASM_SHA256,"explicit immutable guest hash required");
const before=loadavg(),started=new Date().toISOString();
let engine,setup_ns=null;
const start=measure?performance.now():0;
if(mode==="peggy")engine={query:createReference(),close(){}};
else engine=await createWasmQuery(wasm,mode);
if(measure)setup_ns=Math.round((performance.now()-start)*1e6);
let result,stats_before,stats_after,stats_closed;
try{
  stats_before=engine.stats?.()??null;
  result=runSuite(engine.query,groups,{measure});
  stats_after=engine.stats?.()??null;
}finally{engine.close();stats_closed=engine.stats?.()??null;}
if(stats_closed){
  assert.equal(stats_closed.liveAllocations,0);
  assert.equal(stats_closed.allocations,stats_closed.frees);
}
console.log(JSON.stringify({
  schema_version:1,scope:"typed Search Main host values, not parser kernel",mode,measure,
  corpus_sha256:CORPUS_SHA256,grammar_sha256:grammarPin,initializer_sha256:initPin,
  wasm_sha256:wasmSha,wasm_bytes:wasm.length,peggy_version:"5.1.1",
  // Current checked-out sources, not an attestation of the supplied binary build.
  source_sha256:Object.fromEntries(["bench.mjs","loop.mjs","reference.cjs","../../examples/search-query-browser/preflight.mjs","../../examples/search-query-browser/query.blood","../../examples/search-query-browser/package.blood","../../examples/peg-query-browser/host.mjs","../../examples/peg-query-browser/workspace.mjs",...["ast.blood","generated.blood","hooks.blood","package.blood","parse.blood","projection.blood"].map(p=>"../../pkg/lang/search/"+p)].map(p=>[p,sha(readFileSync(new URL(p,import.meta.url)))])),
  runtime:process.versions,host:{arch:arch(),platform:platform(),cpu:cpus()[0]?.model,cpus:cpus().length,load_before:before,load_after:loadavg()},
  started,finished:new Date().toISOString(),setup_ns,stats_before,stats_after,stats_closed,
  output_capacity_bytes:65536,sample_policy:{minimum_calibration_ns:100000000,warmups:2,samples:7,clock:"performance.now",max_rounds:65536},
  ...result,
}));
