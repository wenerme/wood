// Static reuse of the reviewed Search oracle normalization and tagged
// projection. No parser implementation or dynamic code extraction.
// verifyReference() detects drift in those exact function slices.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const fixture=path.join(__dirname,"../peg-wode-search-grammar");
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const grammarPin="24e85f6b002abbe999b02b299317cee636a37d5f4274fe69b076983c49ac6464";
const initPin="f293c1efc9d1a8a48c3ca7b90a91089c8c678418d5c89a815d12eddb93813a78";
function normalize(v){
 if(v&&typeof v==="object"&&!Array.isArray(v)){
  if(v.type==="compare"){
   const keys=["type","field","operator","value"],flags=[];
   assert.equal(typeof v.field,"string"); assert.equal(typeof v.operator,"string");
   for(const flag of ["mention","negative"])if(Object.hasOwn(v,flag)){assert.equal(v[flag],true);keys.push(flag);flags.push(flag);}
   assert.deepEqual(Object.keys(v).sort(),keys.sort());
   return ["compare",v.field,v.operator,normalize(v.value),flags];
  }
  if(v.type==="literal"){
    const keys=["type","value"],flags=[];
    assert(["string","number"].includes(typeof v.value));
    if(Object.hasOwn(v,"format")){assert(["mention","date","date-time"].includes(v.format));keys.push("format");flags.push(v.format)}
    assert.deepEqual(Object.keys(v).sort(),keys.sort());
    let value=v.value;
    if(typeof value==="number"){
      assert(Number.isFinite(value));const d=new DataView(new ArrayBuffer(8));d.setFloat64(0,value,false);
      value=["f64",...Array.from({length:4},(_,i)=>d.getUint16(i*2,false))];
    }
    return ["literal",value,flags];
  }
  if(v.type==="range"){
    const keys=["maximum","minimum","type"];
    const result=["range",normalize(v.minimum),normalize(v.maximum)];
    if(Object.hasOwn(v,"minimumExclusive")||Object.hasOwn(v,"maximumExclusive")){
      assert.equal(typeof v.minimumExclusive,"boolean");assert.equal(typeof v.maximumExclusive,"boolean");
      keys.push("minimumExclusive","maximumExclusive");result.push(+v.minimumExclusive,+v.maximumExclusive);
    }
    assert.deepEqual(Object.keys(v).sort(),keys.sort());
    return result;
  }
  if(v.type==="keyword"){
   const keys=["type","value"];const flags=[];
   assert.equal(typeof v.value,"string");
   for(const flag of ["negative","exact"])if(Object.hasOwn(v,flag)){assert.equal(v[flag],true);keys.push(flag);flags.push(flag);}
   assert.deepEqual(Object.keys(v).sort(),keys.sort());
   return ["keyword",v.value,flags];
  }
  if(v.type==="logical"){
   assert.deepEqual(Object.keys(v).sort(),["operator","type","value"]);
   assert(["or","and"].includes(v.operator)&&Array.isArray(v.value)&&v.value.length>1);
   return ["logical",v.operator,v.value.map(normalize)];
  }
  assert.deepEqual(Object.keys(v).sort(),["type","value"]);
  if(v.type==="comment"){assert.equal(typeof v.value,"string");return ["comment",v.value];}
  if(v.type==="parentheses"){assert(Array.isArray(v.value)&&v.value.length>0);return ["parentheses",v.value.map(normalize)];}
  assert.equal(v.type,"not");return ["not",normalize(v.value)];
 }
 if(Array.isArray(v))return v.map(normalize);
 return v;
}
function project(v){
    if(v===undefined)return {kind:"undefined"};
    if(v===null)return {kind:"null"};
    if(typeof v==="number"){assert(Number.isSafeInteger(v));return {kind:"integer",value:v};}
    if(typeof v==="string")return {kind:"text",units:Array.from({length:v.length},(_,i)=>v.charCodeAt(i))};
    if(Array.isArray(v))return {kind:"list",items:v.map(project)};
    throw Error("unexpected projection");
  }
function verifyReference(){
  const oracle=fs.readFileSync(path.join(fixture,"oracle.cjs"),"utf8");
  // Compare actual source bytes: Bun transpiles function.toString().
  const own=fs.readFileSync(__filename,"utf8");
  assert.equal(oracle.slice(oracle.indexOf("function normalize(v){"),oracle.indexOf("function literal(v){")).trim(),
    own.slice(own.indexOf("function normalize(v){"),own.indexOf("function project(v){")).trim(),"normalization drift");
  assert.equal(oracle.slice(oracle.indexOf("  function project(v){"),oracle.indexOf("  function row(text,start,group){")).trim(),
    own.slice(own.indexOf("function project(v){"),own.indexOf("function verifyReference(){")).trim(),"tagged projection drift");
  const grammar=fs.readFileSync(path.join(fixture,"capture.peggy"));
  const initializer=fs.readFileSync(path.join(fixture,"reference_init.peggy"));
  assert.equal(hash(grammar),grammarPin,"reviewed grammar pin");
  assert.equal(hash(initializer),initPin,"reviewed initializer pin");
  return {grammar,initializer};
}
function createReference(){
  const {grammar,initializer}=verifyReference();
  const peggy=require(process.env.PEGGY_MODULE||"peggy");
  assert.equal(peggy.VERSION,"5.1.1");
  // Only the pinned reviewed fixture is executed, never caller grammar.
  const parser=peggy.generate(initializer.toString("utf8")+grammar.toString("utf8"),{allowedStartRules:["Main"]});
  return input=>({kind:"accepted",value:project(normalize(parser.parse(input,{startRule:"Main"})))});
}
module.exports={createReference,verifyReference,grammarPin,initPin};
