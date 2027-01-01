import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const dir=path.dirname(fileURLToPath(import.meta.url));
const sha=x=>crypto.createHash("sha256").update(x).digest("hex");
const refPath=path.join(dir,"reference_wrapper.mjs");
assert.equal(sha(fs.readFileSync(refPath)),"2f82147dcf5869251d86d877f1df73672c9b461b9f154d741499603b505a25c1");
const {createParseSearch}=await import(pathToFileURL(refPath));
const grammarDir=path.join(dir,"../peg-wode-search-grammar");
const grammar=fs.readFileSync(path.join(grammarDir,"capture.peggy"),"utf8");
const init=fs.readFileSync(path.join(grammarDir,"reference_init.peggy"),"utf8");
assert.equal(sha(grammar),"24e85f6b002abbe999b02b299317cee636a37d5f4274fe69b076983c49ac6464");
assert.equal(sha(init),"f293c1efc9d1a8a48c3ca7b90a91089c8c678418d5c89a815d12eddb93813a78");
const peggy=require(process.env.PEGGY_MODULE||"peggy");assert.equal(peggy.VERSION,"5.1.1");
const parser=peggy.generate(init+grammar,{allowedStartRules:["Main"]});
const {units,expr}=require("../peg-wode-search-production/typed-goldens.cjs");
const ns="wood.lang.search";
function normalize(v){
 if(v===undefined)return {undefined:true};
 assert(v&&typeof v==="object");
 if(Array.isArray(v))return v.map(normalize);
 if(v.type==="keyword"||v.type==="compare"){
  const allowed=v.type==="keyword"?["negative","exact"]:["mention","negative"];
  const keys=v.type==="keyword"?["type","value"]:["type","field","operator","value"];
  const flags=[];
  for(const f of allowed)if(Object.hasOwn(v,f)){keys.push(f);assert.equal(v[f],true);flags.push(f)}
  assert.deepEqual(Object.keys(v).sort(),keys.sort());
  return v.type==="keyword"?["keyword",v.value,flags]:["compare",v.field,v.operator,normalize(v.value),flags];
 }
 if(v.type==="literal"){
  const keys=["type","value"],format=[];
  if(Object.hasOwn(v,"format")){assert(["date","date-time","mention"].includes(v.format));keys.push("format");format.push(v.format)}
  assert.deepEqual(Object.keys(v).sort(),keys.sort());let data=v.value;
  assert(["number","string"].includes(typeof data));
  if(typeof data==="number"){assert(Number.isFinite(data));let dv=new DataView(new ArrayBuffer(8));dv.setFloat64(0,data,false);data=["f64",...Array.from({length:4},(_,i)=>dv.getUint16(i*2,false))]}
  return ["literal",data,format]
 }
 if(v.type==="range"){
  const keys=["type","minimum","maximum"];const out=["range",normalize(v.minimum),normalize(v.maximum)];
  if(Object.hasOwn(v,"minimumExclusive")||Object.hasOwn(v,"maximumExclusive")){
   assert.equal(typeof v.minimumExclusive,"boolean");assert.equal(typeof v.maximumExclusive,"boolean");
   keys.push("minimumExclusive","maximumExclusive");out.push(+v.minimumExclusive,+v.maximumExclusive)
  }
  assert.deepEqual(Object.keys(v).sort(),keys.sort());return out
 }
 if(v.type==="logical"){assert.deepEqual(Object.keys(v).sort(),["operator","type","value"]);return ["logical",v.operator,normalize(v.value)]}
 assert.deepEqual(Object.keys(v).sort(),["type","value"]);
 if(v.type==="comment")return ["comment",v.value];
 assert(["parentheses","not"].includes(v.type));return [v.type,normalize(v.value)]
}
const rawCases=[
 "", " ", "\t\r\n", "foo bar", "  foo\tbar\n  ", "and or not", "And Or Not", "AND OR NOT","xANDy","xORy","xNOTy","xand","xOr","notx","NOTx","a OR b","a or b","a AND b","a and b","NOT(a)","NOT (a OR b)","foo:bar","-foo","--foo","+foo","@AI:\"where is my car\"","owner:@me","n:-0","n:1e999","n:.5","n:9007199254740993","a:1..*","a:(,3]","d:2024-01-01","a)","(a","()","foo/*x*/bar","/* x */","/*", "/", "/**/","*/","a/b","a\\b","[abc]","{abc}","a.b","a,b","\"x y\"","\"\\uD800\"","\"\\uDC00\"","\"\\uD83D\\uDE00\"","foo\u0000bar","\u0000","\uD800","\uDC00","\uD83D\uDE00","\uD800 a","a \uDC00","a\uD800b","\uDC00\uD800","\uD800:a","n:\"\uD800\"","\uD800 OR b","\uD800/*x*/","é🌱","雪😀","\r\nfoo\t\rbar\n","\t\t+foo\n",
];
for(const c of [9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279,0,8,14,127,133,6158,8203,12287,65278,0x3001]){
 const u=String.fromCodePoint(c);rawCases.push(u,u+"a"+u,"a"+u+"b","a"+u+"AND"+u+"b","/*"+u+"x"+u+"*/")
}
const original=[];
for(const file of ["wode-test-cases.json","full-test-cases.json"]){const j=JSON.parse(fs.readFileSync(path.join(grammarDir,file),"utf8"));original.push(...j.cases)}
assert.equal(original.length,75);
const unique=[...new Set([...original.map(c=>c.input),...rawCases])];
const traces=[];
let calls=[];
const parseSearch=createParseSearch(s=>{calls.push(s);return parser.parse(s,{startRule:"Main"})});
assert.deepEqual(parseSearch(undefined),[]);assert.deepEqual(parseSearch(null),[]);assert.equal(calls.length,0);
const expected=unique.map(input=>{
 calls=[];
 const value=normalize(parseSearch(input));
 assert(calls.length<=1);
 const start=input.match(/^[ \t\r\n]*/)[0].length;
 const end=input.length-input.slice(start).match(/[ \t\r\n]*$/)[0].length;
 if(calls.length)assert.equal(calls[0],input.slice(start,end));
 const trace={input,start,end,grammar:calls.length===1,utf8:input.isWellFormed(),expected:value};
 traces.push(trace);
 const orig=original.find(c=>c.input===input);if(orig)assert.deepEqual(value,orig.expected,"upstream wrapper golden "+JSON.stringify(input));
 return trace
});
const groups=[];for(let i=0;i<expected.length;i+=12)groups.push(expected.slice(i,i+12));
const rows=groups.map(g=>g.map(c=>"    WrapperExpected{input:"+units(c.input)+",utf8:"+c.utf8+",query:"+ns+".Query{items:["+c.expected.map(expr).join(",")+"]}},").join("\n"));
const fallible=rows.map(row=>row.includes(")?"));
const consumerCode="// Independent pinned Wode parseSearch wrapper expectations.\nnamespace wood.examples.search_typed\n"+
rows.map((row,i)=>"priv fn wrapper_expected_"+i+"()->Vec<WrapperExpected>"+(fallible[i]?" fails {"+ns+".ValueError}":"")+"{[\n"+row+"\n]}\n").join("")+
"priv fn wrapper_expected_groups()->u64{"+groups.length+"u64}\npriv fn wrapper_expected_cases(group:u64)->Vec<WrapperExpected> fails {"+ns+".ValueError}{match group{\n"+
groups.map((g,i)=>"    "+i+"u64=>wrapper_expected_"+i+"()"+(fallible[i]?"?":"")+",\n").join("")+"    _=>[],\n}}\n"+
"priv fn wrapper_expected_count()->u64{"+expected.length+"u64}\n";
const routeCode="// Independently observed Wode wrapper branch, ASCII trim bounds and known route.\nnamespace wood.lang.search\npriv struct RouteExpected{input:Vec<u16>,start:u64,end:u64,grammar:bool}\n"+
groups.map((g,i)=>"priv fn route_expected_"+i+"()->Vec<RouteExpected>{[\n"+g.map(c=>"    RouteExpected{input:"+units(c.input)+",start:"+c.start+"u64,end:"+c.end+"u64,grammar:"+c.grammar+"},").join("\n")+"\n]}\n").join("")+
"priv fn route_expected(group:u64)->Vec<RouteExpected>{match group{\n"+
groups.map((g,i)=>"    "+i+"u64=>route_expected_"+i+"(),\n").join("")+"    _=>[],\n}}\n"+
"test \"Wode reference wrapper branch and ASCII trim bounds match all independent observations\" {\n    let count=0u64\n    for group in 0u64.."+groups.length+"u64{\n        for c in route_expected(group){\n            let remaining=1000000u64\n            let prepared=search_prepare(c.input,mut remaining)?\n            assert prepared.start==c.start&&prepared.end==c.end&&prepared.grammar==c.grammar\n            assert remaining==999999u64-c.input.len()\n            count=count+1u64\n        }\n    }\n    assert count=="+expected.length+"u64\n}\n";
const outputs=[[path.join(dir,"../../examples/search-typed/wrapper_goldens.blood"),consumerCode],[path.join(dir,"../../pkg/lang/search/wrapper_reference_tests.blood"),routeCode]];
for(const [file,code] of outputs){if(process.argv.includes("--write"))fs.writeFileSync(file,code);else assert.equal(fs.readFileSync(file,"utf8"),code)}
const counts={cases:expected.length,grammar:traces.filter(c=>c.grammar).length,fast:traces.filter(c=>!c.grammar&&c.start!==c.end).length,empty:traces.filter(c=>c.start===c.end).length,utf8:traces.filter(c=>c.utf8).length,rawSurrogates:traces.filter(c=>!c.utf8).length,wodeGoldens:original.length,typedSha256:sha(consumerCode),routeSha256:sha(routeCode)};
console.log(JSON.stringify(counts));
