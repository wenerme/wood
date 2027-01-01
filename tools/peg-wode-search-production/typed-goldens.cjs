// The expected typed values come from independently transcribed Wode
// test expectations, not from generated Capture or the typed parser.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const dir=__dirname;
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
function read(name,hash){
 const a=fs.readFileSync(path.join(dir,"../peg-wode-search-grammar",name));
 assert.equal(sha(a),hash);const j=JSON.parse(a);assert.equal(j.commit,"52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d");assert.equal(j.blob,"44c78b2c41a6ee56426e8a1c1e70211a36980b4e");return j.cases
}
const cases=[...read("wode-test-cases.json","d8204864d274467ff16bc5e0a011f59e5d17dd2d509e560e8313928562ceeba1"),...read("full-test-cases.json","5d8679e4024c0fae0a5a35e46130b3acc2b8880922d901e9061fd5b284a7786b")];
assert.equal(cases.length,75);assert.equal(new Set(cases.map(c=>c.input)).size,75);
const ns="wood.lang.search";
function units(s){assert.equal(typeof s,"string");return "["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]"}
const text=s=>ns+".Text.new("+units(s)+")";
const flags=(value,allowed)=>{assert(Array.isArray(value));assert.equal(new Set(value).size,value.length);assert(value.every(x=>allowed.includes(x)));return x=>value.includes(x)};
function literal(v){
 const [tag,value,format]=v;assert.equal(tag,"literal");assert.equal(v.length,3);assert(Array.isArray(format));
 if(format.length){assert.equal(format.length,1);assert(["date","date-time"].includes(format[0]));assert.equal(typeof value,"string");return ".Date{raw:"+JSON.stringify(value)+",format:"+ (format[0]==="date"?".Date":".DateTime")+"}"}
 if(typeof value==="string")return ".Text{value:"+text(value)+"}";
 assert.equal(value.length,5);assert.equal(value[0],"f64");
 let bits=0n;for(const word of value.slice(1)){assert(Number.isInteger(word)&&word>=0&&word<=65535);bits=(bits<<16n)|BigInt(word)}
 return ".Number{value:"+ns+".Number.new(std.f64.from_bits("+bits+"u64))?}";
}
function bound(v){
 if(v&&typeof v==="object"&&!Array.isArray(v)){assert.deepEqual(v,{undefined:true});return ".None"}
 return ".Some("+literal(v)+")";
}
const compareOp={eq:".Eq",ne:".Ne",gt:".Gt",gte:".Gte",lt:".Lt",lte:".Lte"};
function expr(v){
 const tag=v[0];
 if(tag==="keyword"){assert.equal(v.length,3);const f=flags(v[2],["negative","exact"]);return ".Keyword{value:"+text(v[1])+",negative:"+f("negative")+",exact:"+f("exact")+"}"}
 if(tag==="comment"){assert.equal(v.length,2);return ".Comment{value:"+text(v[1])+"}"}
 if(tag==="parentheses"){assert.equal(v.length,2);return ".Group{items:["+v[1].map(expr).join(",")+"]}"}
 if(tag==="not"){assert.equal(v.length,2);return ".Not{operand:Box.new<"+ns+".Expr>("+expr(v[1])+")}"}
 if(tag==="logical"){assert.equal(v.length,3);assert(["or","and"].includes(v[1]));return ".Logical{operator:"+(v[1]==="or"?".Or":".And")+",items:["+v[2].map(expr).join(",")+"]}"}
 assert.equal(tag,"compare");assert.equal(v.length,5);
 const [_,field,op,value,rawFlags]=v;const f=flags(rawFlags,["mention","negative"]);let condition;
 if(f("mention")){assert.equal(op,"match");assert.equal(value[0],"literal");assert.deepEqual(value[2],[]);condition=".MentionQualifier{value:"+text(value[1])+"}"}
 else if(op==="range"){
  assert.equal(value[0],"range");assert([3,5].includes(value.length));
  let form=".InclusiveDots";
  if(value.length===5){assert([0,1].includes(value[3])&&[0,1].includes(value[4]));form=".Interval{minimum_exclusive:"+Boolean(value[3])+",maximum_exclusive:"+Boolean(value[4])+"}"}
  condition=".Range{value:"+ns+".Range{minimum:"+bound(value[1])+",maximum:"+bound(value[2])+",form:"+form+"}}";
 }else if(value[0]==="literal"&&value[2][0]==="mention"){
  assert.deepEqual(value[2],["mention"]);assert(["eq","ne"].includes(op));condition=".Mention{operator:"+compareOp[op]+",value:"+ns+".MentionName.new("+JSON.stringify(value[1])+")?}";
 }else if(op==="match"){condition=".Match{value:"+literal(value)+"}"}
 else{assert(compareOp[op]);condition=".Compare{operator:"+compareOp[op]+",value:"+literal(value)+"}"}
 return ".Compare{value:"+ns+".Comparison{field:"+ns+".Field.new("+JSON.stringify(field)+")?,negative:"+f("negative")+",condition:"+condition+"}}";
}
module.exports={units,expr};
if(require.main===module){
const groups=[];for(let i=0;i<cases.length;i+=15)groups.push(cases.slice(i,i+15));
const rows=groups.map(g=>g.map(c=>"    TypedExpected{input:"+units(c.input)+",query:"+ns+".Query{items:["+c.expected.map(expr).join(",")+"]}},").join("\n"));
const fallible=rows.map(row=>row.includes(")?"));
const code="// Independent typed public AST expectations from 75 pinned Wode tests.\nnamespace wood.examples.search_typed\n"+
rows.map((row,i)=>"priv fn typed_expected_"+i+"()->Vec<TypedExpected>"+(fallible[i]?" fails {"+ns+".ValueError}":"")+"{[\n"+row+"\n]}\n").join("")+
"priv fn typed_expected_groups()->u64{"+groups.length+"u64}\npriv fn typed_expected_cases(group:u64)->Vec<TypedExpected> fails {"+ns+".ValueError}{match group{\n"+
groups.map((g,i)=>"    "+i+"u64=>typed_expected_"+i+"()"+(fallible[i]?"?":"")+",\n").join("")+"    _=>[],\n}}\n";
const output=path.resolve(dir,"../../examples/search-typed/typed_goldens.blood");
if(process.argv[2]==="--write")fs.writeFileSync(output,code);else assert.equal(fs.readFileSync(output,"utf8"),code,"typed golden drift");
console.log(JSON.stringify({cases:cases.length,source:"Wode independently recorded test expectations",sha256:sha(code)}));
}
