import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),dir=path.dirname(fileURLToPath(import.meta.url));
const sha=x=>crypto.createHash("sha256").update(x).digest("hex");
async function pinned(relative,hash){
 const file=path.resolve(dir,relative);assert.equal(sha(fs.readFileSync(file)),hash);
 return import(pathToFileURL(file));
}
const {createOptimizer}=await pinned("reference_optimizer.mjs","be4f3ce847d2bf4b09dd76e4601d4d39ad0ffdc43c579a41ae54ce0c2328fa58");
const {deepEqual}=await pinned("reference_deepEqual.mjs","ccc0d221bc1798df6a1ba78a413efb53dfe21779449e38d957294bf558c28539");
const {createModel}=await pinned("reference_model.mjs","a32ab2b32b5b8a8494209b6a8d0114af0e9215ff4958a85aa27e8a73e703b2b4");
const {createFormatter}=await pinned("../peg-wode-search-format/reference_formatter.mjs","843558309c86d6f143730c25e9e1a0019913f60c67230fe177616d35d6a5b4bd");
const {createParseSearch}=await pinned("../peg-wode-search-wrapper/reference_wrapper.mjs","2f82147dcf5869251d86d877f1df73672c9b461b9f154d741499603b505a25c1");
const ts=process.env.TS_PATTERN_MODULE;assert(ts&&sha(fs.readFileSync(ts))==="b26b1d689751f55c313e040c2478b00031506347ab6190e7af3e33b156536e6b");
const {match}=require(ts);
const grammarDir=path.join(dir,"../peg-wode-search-grammar");
const grammar=fs.readFileSync(path.join(grammarDir,"capture.peggy"),"utf8"),init=fs.readFileSync(path.join(grammarDir,"reference_init.peggy"),"utf8");
assert.equal(sha(grammar),"24e85f6b002abbe999b02b299317cee636a37d5f4274fe69b076983c49ac6464");
assert.equal(sha(init),"f293c1efc9d1a8a48c3ca7b90a91089c8c678418d5c89a815d12eddb93813a78");
const peggy=require(process.env.PEGGY_MODULE||"peggy");assert.equal(peggy.VERSION,"5.1.1");
const parser=peggy.generate(init+grammar,{allowedStartRules:["Main"]});
const parse=s=>parser.parse(s,{startRule:"Main"}),parseSearch=createParseSearch(parse);
const {formatSearch}=createFormatter(parse,match);
const optimizeSearchExpr=createOptimizer(deepEqual,formatSearch,parse);
const {matches,evaluate,not3}=createModel();
const {expr}=require("../peg-wode-search-production/typed-goldens.cjs");
const ns="wood.lang.search";

function normalize(v){
 if(v===undefined)return {undefined:true};assert(v&&typeof v==="object");
 if(Array.isArray(v))return v.map(normalize);
 if(v.type==="keyword"||v.type==="compare"){
  const allowed=v.type==="keyword"?["negative","exact"]:["mention","negative"];
  const keys=v.type==="keyword"?["type","value"]:["type","field","operator","value"],flags=[];
  for(const f of allowed)if(Object.hasOwn(v,f)){keys.push(f);assert.equal(typeof v[f],"boolean");if(v[f])flags.push(f)}
  assert.deepEqual(Object.keys(v).sort(),keys.sort());
  return v.type==="keyword"?["keyword",v.value,flags]:["compare",v.field,v.operator,normalize(v.value),flags];
 }
 if(v.type==="literal"){
  const keys=["type","value"],format=[];
  if(Object.hasOwn(v,"format")){assert(["date","date-time","mention"].includes(v.format));keys.push("format");format.push(v.format)}
  assert.deepEqual(Object.keys(v).sort(),keys.sort());let data=v.value;assert(["number","string"].includes(typeof data));
  if(typeof data==="number"){assert(Number.isFinite(data));let dv=new DataView(new ArrayBuffer(8));dv.setFloat64(0,data,false);data=["f64",...Array.from({length:4},(_,i)=>dv.getUint16(i*2,false))]}
  return ["literal",data,format]
 }
 if(v.type==="range"){
  const keys=["type"];for(const k of ["minimum","maximum"])if(Object.hasOwn(v,k))keys.push(k);
  const out=["range",normalize(v.minimum),normalize(v.maximum)];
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
function isChain(e){while(e.type==="not")e=e.value;return e.type==="compare"}
function same(a,b){try{assert.deepEqual(a,b);return true}catch{return false}}
// Reference composition: use the *actual original Wode optimizer* for
// each entire direct comparison chain, not a reimplemented complement.
// Enclosing nodes remain unchanged by the explicitly narrower Wood pass.
function referenceSlice(e){
 if(isChain(e)){const result=optimizeSearchExpr([e]);assert.equal(result.length,1);assert.equal(result[0].type,"compare");return result[0]}
 if(e.type==="parentheses"||e.type==="logical")return {...e,value:e.value.map(referenceSlice)};
 if(e.type==="not")return {...e,value:referenceSlice(e.value)};
 return e
}
const atoms=[
 "x:=1","x:!=1","x:>1","x:>=1","x:<1","x:<=1","x:1",
 "x:1..2","x:*..1","x:(,3]","x:[1,2)","y:=me","y:!=me","y:>me","y:<=you",
 "owner:@me","owner:!=@me","owner:=@me",'@AI:"x"',
 "d:>=2024-01-01","d:<2024-01-02T12:30:00Z","n:-0","n:1.5","n:1e999",
 'x:"123"','y:="\u{00a0}x"','y:="\\uD800"',"a.b:>1"
];
const admittedInput=new Set();
for(const atom of atoms)for(const prefix of ["","-","+"])for(let n=0;n<=3;n++)admittedInput.add("NOT ".repeat(n)+prefix+atom);
for(const input of ["NOT x:>1 -y:=me","-x:>1 NOT NOT y:@me","NOT is:ok","NOT -is:ok","NOT is:=ok","-a:>1","NOT @AI:\"x\" n:-0","x:1..* NOT -y:>me"])admittedInput.add(input);
const direct=[...admittedInput].map(input=>{const query=parseSearch(input);assert(query.length&&query.every(isChain),"noncomparison in admitted direct corpus: "+JSON.stringify(input));return {query,label:input,full:true}});
const shapeInput=[
 "(a AND -x:>1) /* hi */ (OR)","NOT NOT (n:>1)","NOT NOT keyword",
 "NOT (x:=1 OR -x:>2)","(NOT x:1)OR x:!=2","a/**/ OR -x:>1",
 "NOT (/* */ x:1)","x:1 OR (NOT y:@me AND -y:>foo)","NOT ((x:=1))",
 "(a /**/)OR -x:>1","x AND (a)OR -x:>1","NOT (a)OR x:1",
 "a NOT -OR -x:>1","/**/ -x:>1","x OR y AND (a)OR -x:>1",
 "NOT --a","a AND (b AND -x:>1)","NOT (a OR b)","/*c*/ (n:-0 -n:>1)",
 "NOT (NOT NOT owner:@me)","NOT NOT (/* only */)","(OR) -@AI:\"x\""
];
const shape=shapeInput.map(input=>({query:parseSearch(input),label:input,full:false}));
const kw=value=>({type:"keyword",value}),group=(...value)=>({type:"parentheses",value}),not=value=>({type:"not",value}),comment=value=>({type:"comment",value}),logic=(operator,...value)=>({type:"logical",operator,value});
shape.push(
 {query:[group()],label:"constructed empty group",full:false},
 {query:[logic("and")],label:"constructed empty logic",full:false},
 {query:[not(not(comment("x")))],label:"constructed comment not chain",full:false},
 {query:[logic("or",comment("x"),...parseSearch("-x:>1"))],label:"constructed comment logical operand",full:false},
 {query:[not(not(kw("keyword"))),...parseSearch("-x:>1")],label:"constructed not keyword",full:false}
);
const docs=[];
for(const words of [[],["a"],["b"],["a","b"],["a","c"],["a","b","c"]])for(const x of [0,1,2,3])for(const y of ["me","you"])docs.push({words:new Set(words),x,y});
let comparisons=0,fullDifferences=0,unknown=0;
const cases=[...direct,...shape].map(c=>{
 const input=normalize(c.query);
 const expected=c.query.map(referenceSlice);
 const full=optimizeSearchExpr(c.query);
 assert.deepEqual(normalize(c.query),input,"input mutated "+c.label);
 if(c.full)assert.deepEqual(normalize(expected),normalize(full),"admitted exact full Wode optimizer "+c.label);
 else if(!same(normalize(expected),normalize(full)))fullDifferences++;
 assert.deepEqual(normalize(expected.map(referenceSlice)),normalize(expected),"reference slice idempotence "+c.label);
 for(const d of docs){assert.equal(matches(expected,d),matches(c.query,d),"original Wode test model truth "+c.label);comparisons++}
 if(c.full){
  for(let i=0;i<c.query.length;i++)for(const d of docs){
   const before=evaluate(c.query[i],d),after=evaluate(expected[i],d);
   assert.equal(after,before,"exact three-valued direct comparison "+c.label);
   if(before===null)unknown++
  }
 }
 return {input,expected:normalize(expected)}
});
// Explicit independent SQL relation table (NULL/incomparable -> unknown).
const opTruth={eq:[false,true,false,null],ne:[true,false,true,null],gt:[false,false,true,null],gte:[false,true,true,null],lt:[true,false,false,null],lte:[true,true,false,null]};
const complement={eq:"ne",ne:"eq",gt:"lte",gte:"lt",lt:"gte",lte:"gt"};
for(const [op,row] of Object.entries(opTruth))for(let i=0;i<4;i++)assert.equal(opTruth[complement[op]][i],not3(row[i]));
const groups=[];for(let i=0;i<cases.length;i+=12)groups.push(cases.slice(i,i+12));
const rows=groups.map(g=>g.map(c=>"    NormalizeExpected{input:"+ns+".Query{items:["+c.input.map(expr).join(",")+"]},expected:"+ns+".Query{items:["+c.expected.map(expr).join(",")+"]}},").join("\n"));
const fallible=rows.map(row=>row.includes(")?"));
const code="// Independent pinned Wode direct comparison optimizer slice and explicit shape-preserving composition.\nnamespace wood.examples.search_typed\n"+
rows.map((row,i)=>"priv fn normalize_expected_"+i+"()->Vec<NormalizeExpected>"+(fallible[i]?" fails {"+ns+".ValueError}":"")+"{[\n"+row+"\n]}\n").join("")+
"priv fn normalize_expected_groups()->u64{"+groups.length+"u64}\npriv fn normalize_expected_cases(group:u64)->Vec<NormalizeExpected> fails {"+ns+".ValueError}{match group{\n"+
groups.map((g,i)=>"    "+i+"u64=>normalize_expected_"+i+"()"+(fallible[i]?"?":"")+",\n").join("")+"    _=>[],\n}}\n"+
"priv fn normalize_expected_count()->u64{"+cases.length+"u64}\n";
const output=path.join(dir,"../../examples/search-typed/normalize_goldens.blood");
if(process.argv.includes("--write"))fs.writeFileSync(output,code);else assert.equal(fs.readFileSync(output,"utf8"),code);
console.log(JSON.stringify({cases:cases.length,exactFullWode:direct.length,shapePreserving:shape.length,expectedFullOptimizerDifferences:fullDifferences,originalWodeModelChecks:comparisons,directUnknownChecks:unknown,sqlTruthTable:24,sha256:sha(code)}));
