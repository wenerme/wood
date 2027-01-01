// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"dd82045dfabad44610c86eadd9aa5fbb6e2a3ddf1904004f64f42add252f48ae");
const ast=p.parser.parse(grammar);
assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
const supported=new Set(["named","action","semantic_and","semantic_not","choice","sequence","literal","class","rule_ref","group","labeled","text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
function check(e){
  assert(supported.has(e.type),e.type);
  if(e.type==="literal")assert(!e.ignoreCase);
  if(e.type==="repeated"){if(e.delimiter)check(e.delimiter);for(const b of [e.min,e.max])if(b)assert.equal(b.type,"constant")}
  for(const child of e.alternatives||e.elements||[])check(child);
  if(e.expression)check(e.expression);
}
for(const r of ast.rules)check(r.expression);
const parser=p.generate(grammar,{allowedStartRules:["start","nested","empty"]});
const corpus=[
 ["",0],["sum:",0],["sum:0",0],["sum:1",0],["sum:000002",0],["sum:123456",0],["sum:1234567",0],
 ["sum:1+2",0],["sum:1+2+3",0],["sum:999999+999999",0],["sum:1+",0],["sum:+1",0],["sum:1++2",0],
 ["sum:1+000001",0],["sum:1 2",0],["sum:1+2x",0],["sum:-1",0],["sum:1.2",0],["sum:０",0],
 ["sum:"+Array.from({length:64},()=>"999999").join("+"),0],
 ["word:",0],["word:let",0],["word:letter",0],["word:lett",0],["word:le",0],["word:letx",0],
 ["word:x",0],["word:abc",0],["word:xyz",0],["word:X",0],["word:let1",0],["word:abc1",0],
 ["truth:",0],["truth:x",0],["truth:y",0],["truth:xx",0],["truth:xy",0],["truth:x😀",0],
 ["x",1],["(x)",1],["((x))",1],["((x)",1],["",1],["",2],["x",2],["sum:2+3+4",3]
];
const unique=[...new Map(corpus.map(c=>[JSON.stringify(c),c])).values()];
const units=s=>"["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]";
function literal(v){
  if(typeof v==="number"){assert(Number.isSafeInteger(v));return `.Integer{value:${v}i64}`; }
  if(v===undefined)return ".Undefined";
  if(v===null)return ".Null";
  if(typeof v==="string")return `.Text{units:${units(v)}}`;
  if(Array.isArray(v))return `.List{items:[${v.map(literal).join(",")}]}`;
  throw Error("unexpected Peggy result");
}
let accepted=0, rejected=0;
const cases=unique.map(([text,start])=>{
  const startRule=start===0?undefined:start===1?"nested":start===2?"empty":"start";
  let expected;
  try{expected=`.Some(${literal(parser.parse(text,startRule===undefined?{}:{startRule}))})`;accepted++}
  catch(e){if(!(e instanceof parser.SyntaxError))throw e;expected=".None";rejected++}
  return `        Expected{input:${units(text)},start:${start}u8,value:${expected}},`;
});
const groups=[];
for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
const content="// Independent Peggy 5.1.1 native semantic hook value oracle.\nnamespace wood.examples.peg_semantic_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-semantic-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
