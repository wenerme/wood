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
const {createOptimizer}=await pinned("../peg-wode-search-normalize/reference_optimizer.mjs","be4f3ce847d2bf4b09dd76e4601d4d39ad0ffdc43c579a41ae54ce0c2328fa58");
const {deepEqual}=await pinned("../peg-wode-search-normalize/reference_deepEqual.mjs","ccc0d221bc1798df6a1ba78a413efb53dfe21779449e38d957294bf558c28539");
const {createModel}=await pinned("../peg-wode-search-normalize/reference_model.mjs","a32ab2b32b5b8a8494209b6a8d0114af0e9215ff4958a85aa27e8a73e703b2b4");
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
// Exact upstream example test cases, then generated deterministic variants.
// All expectations come from the pinned original optimizer itself.
const input=[
 "( a )","NOT a","NOT -a","NOT is:ok","NOT -is:ok","NOT is:=ok","-a:>1","NOT (NOT -a)",
 "x AND NOT y","a AND (b AND c)","NOT (a OR b)","c AND (a OR b)","a (OR) b",
 "(a /**/)OR b","NOT (a)OR b","a NOT -OR b","x AND (a)OR b","x AND NOT (a)OR b",
 "x OR y AND (a)OR b","(a) /**/ OR b","a /**/ OR b","/**/ a","NOT --a",
 "NOT NOT (a)","NOT (/**/)","/* keep */ NOT a","NOT /* keep */","NOT (a b)",
 "NOT \"a b\"","NOT -\"a b\"","NOT \"\\uD800\"","NOT \"OR\"","NOT OR","NOT -OR",
 "NOT a(b","NOT /**/ /* retained */","(a)AND (b)","(a)NOT b","(a)/**//**/OR b",
 "a /**//**/ OR b","(a) /* retained */ OR b","a OR /**/ b","(NOT a)/**/OR b",
 "NOT NOT NOT --a","NOT (NOT --a)","NOT (a AND -x:>1)","NOT NOT (NOT owner:@me)",
 "NOT x:1..2","NOT -x:(,3]","NOT -owner:@me","NOT @AI:\"x\""
];
const explicitExpected=["a","-a","a","-is:ok","is:ok","is:!=ok","a:<=1","-a","x AND -y","a AND b AND c","NOT (a OR b)","c AND (a OR b)","a (OR) b","(a /**/)OR b","NOT (a)OR b","a NOT -OR b","x AND (a)OR b","x AND NOT (a)OR b","x OR y AND (a)OR b","(a) /**/ OR b","a /**/ OR b","a","NOT --a"];
for(let i=0;i<explicitExpected.length;i++)assert.equal(formatSearch(optimizeSearchExpr(parseSearch(input[i]))),explicitExpected[i]);
const casesInput=new Map();for(const s of input)casesInput.set(s,parseSearch(s));
const atoms=["a","-a","b","-b","--a","(a)","(OR)","(a b)","(a OR b)","(a AND b)","x:=1","-x:>2","owner:@me","\"a b\"","-\"a b\"","/**/","/* visible */"];
for(const a of atoms){for(const pre of ["NOT ","NOT NOT ","NOT NOT NOT ","("]){const s=pre+a+(pre==="("?")":"");casesInput.set(s,parseSearch(s))}}
for(const a of atoms.slice(0,12))for(const b of atoms.slice(0,12))for(const op of [" AND "," OR "]){const s=a+op+b;casesInput.set(s,parseSearch(s))}
for(const a of ["a","(a)","NOT (a)","x AND (a)","-x:>1","(NOT NOT -x:>1)"])for(const gap of [""," "," /**/ "," /**//**/ "," /* x */ "])for(const op of ["AND","OR","NOT"]){const s=a+gap+op+" b";casesInput.set(s,parseSearch(s))}
let seed=0x7a8215ac;const rnd=n=>{seed=(Math.imul(seed,1103515245)+12345)>>>0;return(seed>>>8)%n};const pieces=["a","b","NOT "," AND "," OR ","(",")"," ","/**/","/* hi */","-a","--a","x:>1","-x:=1","owner:@me","\"OR\"","\"x y\""];
for(let i=0;i<200;i++){let s="";for(let j=0,n=1+rnd(7);j<n;j++)s+=pieces[rnd(pieces.length)];casesInput.set(s,parseSearch(s));}
const kw=value=>({type:"keyword",value}),group=(...value)=>({type:"parentheses",value}),not=value=>({type:"not",value}),comment=value=>({type:"comment",value}),logic=(operator,...value)=>({type:"logical",operator,value});
for(const [i,q] of [
 [group()], [logic("and")], [not(not(comment("x")))], [logic("or",comment("x"),kw("a"))],
 [not(kw("-a"))],[not({...kw("-a"),negative:true})],[not(kw("a(b"))],[not(kw("AND"))],
 [not(group(kw("a"),kw("b")))], [logic("or",kw("a"),logic("or",kw("b"),kw("c")))],
 [group(not(not(kw("a")))),comment(""),kw("OR"),kw("b")],
 [group(...parseSearch("-x:>1")),comment(""),kw("OR")],
 [not({...kw("\ud800"),exact:true})],
 [not(logic("and",comment(""),kw("a"),comment("visible")))]
].entries())casesInput.set("constructed "+i,q);
let changes=0,formatable=0;const cases=[];
for(const [label,q] of casesInput){
  const before=normalize(q);const expected=normalize(optimizeSearchExpr(q));assert.deepEqual(normalize(q),before,"input mutated "+label);
  assert.deepEqual(normalize(optimizeSearchExpr(optimizeSearchExpr(q))),expected,"idempotent "+label);
  if(JSON.stringify(before)!==JSON.stringify(expected))changes++;
  // Exact expected AST, not formatter readback; malformed inputs can be
  // unformattable and this does not imply optimizer failure.
  try{formatSearch(optimizeSearchExpr(q));formatable++}catch{}
  cases.push({input:before,expected});
}
const groups=[];for(let i=0;i<cases.length;i+=12)groups.push(cases.slice(i,i+12));
const rows=groups.map(g=>g.map(c=>"    OptimizeExpected{input:"+ns+".Query{items:["+c.input.map(expr).join(",")+"]},expected:"+ns+".Query{items:["+c.expected.map(expr).join(",")+"]}},").join("\n"));
const fallible=rows.map(row=>row.includes(")?"));
const code="// Exact independent pinned Wode optimizer AST fixtures.\nnamespace wood.examples.search_typed\n"+
rows.map((row,i)=>"priv fn optimize_expected_"+i+"()->Vec<OptimizeExpected>"+(fallible[i]?" fails {"+ns+".ValueError}":"")+"{[\n"+row+"\n]}\n").join("")+
"priv fn optimize_expected_groups()->u64{"+groups.length+"u64}\npriv fn optimize_expected_cases(group:u64)->Vec<OptimizeExpected> fails {"+ns+".ValueError}{match group{\n"+
groups.map((g,i)=>"    "+i+"u64=>optimize_expected_"+i+"()"+(fallible[i]?"?":"")+",\n").join("")+"    _=>[],\n}}\n"+
"priv fn optimize_expected_count()->u64{"+cases.length+"u64}\n";
const output=path.join(dir,"../../examples/search-typed/optimize_goldens.blood");
if(process.argv.includes("--write"))fs.writeFileSync(output,code);else assert.equal(fs.readFileSync(output,"utf8"),code);
console.log(JSON.stringify({cases:cases.length,changed:changes,unchanged:cases.length-changes,originalExplicitExamples:23,formattable:formatable,unformattable:cases.length-formatable,sha256:sha(code)}));
