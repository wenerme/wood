import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {fileURLToPath,pathToFileURL} from "node:url";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const dir=path.dirname(fileURLToPath(import.meta.url));
const sha=x=>crypto.createHash("sha256").update(x).digest("hex");
const formatterPath=path.join(dir,"reference_formatter.mjs");
assert.equal(sha(fs.readFileSync(formatterPath)),"843558309c86d6f143730c25e9e1a0019913f60c67230fe177616d35d6a5b4bd");
const wrapperPath=path.join(dir,"../peg-wode-search-wrapper/reference_wrapper.mjs");
assert.equal(sha(fs.readFileSync(wrapperPath)),"2f82147dcf5869251d86d877f1df73672c9b461b9f154d741499603b505a25c1");
const {createFormatter}=await import(pathToFileURL(formatterPath));
const {createParseSearch}=await import(pathToFileURL(wrapperPath));
const modulePath=process.env.TS_PATTERN_MODULE;
assert(modulePath,"Set TS_PATTERN_MODULE to the verified 5.9.2 dist/index.cjs");
assert.equal(sha(fs.readFileSync(modulePath)),"b26b1d689751f55c313e040c2478b00031506347ab6190e7af3e33b156536e6b");
const {match}=require(modulePath);
const grammarDir=path.join(dir,"../peg-wode-search-grammar");
const grammar=fs.readFileSync(path.join(grammarDir,"capture.peggy"),"utf8");
const init=fs.readFileSync(path.join(grammarDir,"reference_init.peggy"),"utf8");
assert.equal(sha(grammar),"24e85f6b002abbe999b02b299317cee636a37d5f4274fe69b076983c49ac6464");
assert.equal(sha(init),"f293c1efc9d1a8a48c3ca7b90a91089c8c678418d5c89a815d12eddb93813a78");
const peggy=require(process.env.PEGGY_MODULE||"peggy");assert.equal(peggy.VERSION,"5.1.1");
const parser=peggy.generate(init+grammar,{allowedStartRules:["Main"]});
const parse=s=>parser.parse(s,{startRule:"Main"});
const parseSearch=createParseSearch(parse);
const {formatSearch,quoteSearchString}=createFormatter(parse,match);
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
  for(const f of allowed)if(Object.hasOwn(v,f)){keys.push(f);assert.equal(typeof v[f],"boolean");if(v[f])flags.push(f)}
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
function equal(a,b){try{assert.deepEqual(a,b);return true}catch{return false}}
const kw=(value,flags={})=>({type:"keyword",value,...flags}), lit=(value,format)=>format?{type:"literal",value,format}:{type:"literal",value}, cmp=(field,operator,value,extra={})=>({type:"compare",field,operator,value,...extra}), group=(...value)=>({type:"parentheses",value}), logic=(operator,...value)=>({type:"logical",operator,value}), not=value=>({type:"not",value}), comment=value=>({type:"comment",value});
const roundtrip=[
 'a -b "exact phrase" -"x"',
 'a:ok a:=1 a:>1 a:<1 a:>=1 a:<=1 a:!=1 a:1..2 a:*..1 a:1..* a:[1,2] a:(1,2) a:[1,2) a:(1,2] a:(,3]',
 'NOT (A B) AND (a:ok AND size:>1)',
 'owner:@me owner:!=@me @AI:"Where is my car"',
 'a OR b AND NOT c',
 '(a OR b) AND c',
 '/* hint */ a',
 'tag:foo-bar version:1.2.3 d:2024-01-01T10:00:00-08:00',
 'a:["a,b",z] a:"*"..z a:[x,"]"]',
 '(x:"[a,b")',
];
for(const s of roundtrip)assert.equal(formatSearch(parseSearch(s)),s,"original Wode format golden");
const constructed=[
 {query:[cmp("a","match",lit("123"))],output:'a:"123"'},
 {query:[cmp("a","match",lit(""))],output:'a:""'},
 {query:[cmp("a","match",lit('say "hi"'))],output:'a:"say \\"hi\\""'},
 {query:[cmp("a","match",lit("@me"))],output:'a:"@me"'},
 {query:[cmp("a","match",lit("2024-01-01"))],output:'a:"2024-01-01"'},
 {query:[kw("a\\b",{exact:true})],output:'"a\\\\b"'},
 {query:[not(logic("or",kw("a"),kw("b")))],output:"NOT (a OR b)"},
 {query:[logic("and",kw("c"),logic("or",kw("a"),kw("b")))],output:"c AND (a OR b)"},
 {query:[comment("")],output:"/**/"},
 {query:[kw("-archived")],output:null},
 {query:[group(kw("x OR y"))],output:null},
 {query:[...parseSearch("/*"),...parseSearch("is:open /* note */")],output:null},
];
for(const c of constructed){
 if(c.output===null)assert.throws(()=>formatSearch(c.query));
 else assert.equal(formatSearch(c.query),c.output);
}
const extraInput=[
 "NOT (a OR b) x -OR","n:-0","owner:=@me","-@f:\"x\"","a:1.5","a:1.5..*","a:1e21","a:9007199254740992","a:9007199254740991","a:-9007199254740991","a:1e999","a:0.000001","a:1e-7",
 'n:"001"','n:"-"','n:"]"','n:"["','n:"()"','n:"a,b"','n:"a..b"','n:"*"','n:"@x"','n:"foo/*bar"','n:"a\u00a0b"','n:"a\u000bb"',
 'a:"\\uD800"','"\\uDC00"','"\\uD83D\\uDE00"','"\\u0000"','"\\u007f"','"\\u0008"','"foo\\r\\n\\tbar"',
 'a OR b AND NOT c','x AND (a OR b)','(a)OR b','(a)NOT b','(a) -OR','(a/**/)AND b','a OR (b OR c)','NOT(x)','NOT NOT a','a "x"b','"a"b','foo(bar','(foo(bar )','/* x */','/* */','/*','foo/*x*/bar','/*a*//*b*/','*/','a OR','OR (a)','NOT','AND','a NOT','a (OR) b',
 'd:2024-01-01T10:00:00+8:5','d:0000-00-99','a:[,]','a:*..*','a:"!"..">"','a:["a,b","]"]','a:"x."..y'
];
const old=[];
for(const name of ["wode-test-cases.json","full-test-cases.json"]){const j=JSON.parse(fs.readFileSync(path.join(grammarDir,name),"utf8"));old.push(...j.cases.map(c=>c.input))}
const inputs=[...new Set([...roundtrip,...old,...extraInput])];
const queries=[...inputs.map(input=>({query:parseSearch(input),label:input})),...constructed.map((c,i)=>({query:c.query,label:"original constructed "+i}))];
queries.push(
 {query:[kw("NOT"),group(kw("a"))],label:"operator word exact flag change"},
 {query:[group(kw("a")),kw("OR")],label:"closed adjacency"},
 {query:[comment("x*/y")],label:"invalid comment terminator"},
 {query:[comment(" x")],label:"invalid comment trim"},
 {query:[group()],label:"empty group"},
 {query:[logic("and",kw("x"))],label:"invalid singleton logical"},
 {query:[logic("or",kw("x"),comment("c"))],label:"comment operand"},
 {query:[not(comment("c"))],label:"comment not"},
 {query:[cmp("d","match",lit("not-date","date"))],label:"invalid date"},
 {query:[cmp("n","match",lit(-0))],label:"constructed negative zero"},
 {query:[kw("\uD800",{exact:true})],label:"raw high surrogate"},
 {query:[kw("\uDC00",{exact:true})],label:"raw low surrogate"}
);
const expected=queries.map(c=>{
 const q=normalize(c.query);let output;
 try{output=formatSearch(c.query)}catch{return {query:q,output:null,refusal:"Refused",label:c.label}}
 if(!equal(normalize(parseSearch(output)),q))return {query:q,output:null,refusal:"RoundTripChanged",label:c.label};
 return {query:q,output,refusal:"None",label:c.label}
});
const quotes=["","abc","a\"b\\c","\x00\b\t\n\r\x1f\x7f","🌱","\uD800","\uDC00","\uD800\uDC00\uD800","\u00a0\u2028\u2029\ufeff",String.fromCharCode(...Array.from({length:128},(_,i)=>i))];
const groups=[];for(let i=0;i<expected.length;i+=12)groups.push(expected.slice(i,i+12));
const rows=groups.map(g=>g.map(c=>"    FormatExpected{query:"+ns+".Query{items:["+c.query.map(expr).join(",")+"]},output:"+(c.output===null?".None":".Some("+units(c.output)+")")+",refusal:."+c.refusal+"},").join("\n"));
const fallible=rows.map(row=>row.includes(")?"));
const code="// Independent pinned Wode formatSearch, strict typed readback and quote expectations.\nnamespace wood.examples.search_typed\n"+
rows.map((row,i)=>"priv fn format_expected_"+i+"()->Vec<FormatExpected>"+(fallible[i]?" fails {"+ns+".ValueError}":"")+"{[\n"+row+"\n]}\n").join("")+
"priv fn format_expected_groups()->u64{"+groups.length+"u64}\npriv fn format_expected_cases(group:u64)->Vec<FormatExpected> fails {"+ns+".ValueError}{match group{\n"+
groups.map((g,i)=>"    "+i+"u64=>format_expected_"+i+"()"+(fallible[i]?"?":"")+",\n").join("")+"    _=>[],\n}}\n"+
"priv fn format_expected_count()->u64{"+expected.length+"u64}\n"+
"priv fn quote_expected_cases()->Vec<QuoteExpected>{[\n"+quotes.map(value=>"    QuoteExpected{input:"+units(value)+",output:"+units(quoteSearchString(value))+"},").join("\n")+"\n]}\n";
const file=path.join(dir,"../../examples/search-typed/format_goldens.blood");
if(process.argv.includes("--write"))fs.writeFileSync(file,code);else assert.equal(fs.readFileSync(file,"utf8"),code);
const counts={formatCases:expected.length,admitted:expected.filter(c=>c.refusal==="None").length,unsupportedNumber:expected.filter(c=>c.refusal==="UnsupportedNumber").length,wodeRefused:expected.filter(c=>c.refusal==="Refused").length,roundTripChanged:expected.filter(c=>c.refusal==="RoundTripChanged").length,quotes:quotes.length,originalRoundtrip:roundtrip.length,originalConstructed:constructed.length,originalParseGoldens:old.length,sha256:sha(code)};
console.log(JSON.stringify(counts));
if(process.env.FORMAT_DEBUG==="1")console.log(JSON.stringify(expected.filter(c=>c.refusal!=="None").map(c=>[c.label,c.refusal])));
