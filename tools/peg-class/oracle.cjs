// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
const ast=p.parser.parse(grammar);
assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
const supported=new Set(["named","choice","sequence","literal","class","rule_ref","group","labeled","text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
function check(e){
  assert(supported.has(e.type),e.type);
  if(e.type==="literal")assert(!e.ignoreCase);
  if(e.type==="repeated"){assert(!e.delimiter);for(const b of [e.min,e.max])if(b)assert.equal(b.type,"constant")}
  for(const child of e.alternatives||e.elements||[])check(child);
  if(e.expression)check(e.expression);
}
for(const r of ast.rules)check(r.expression);
const parser=p.generate(grammar,{allowedStartRules:["start","nested","empty"]});
const corpus=[
  ["seq:ab",0],["seq:a",0],["seq:abc",0],["choice:a",0],["choice:b",0],["choice:c",0],
  ["text:a",0],["text:ab",0],["text:",0],["text:abc",0],["optional:",0],["optional:a",0],["optional:aa",0],
  ["star:",0],["star:aaaa",0],["star:aaab",0],["repeat:a",0],["repeat:aa",0],["repeat:aaa",0],["repeat:",0],["repeat:aaaa",0],
  ["look:a",0],["look:b",0],["look:",0],["look:ab",0],["plk1:ab",0],["plk1:a",0],["plk2:ab",0],["plk2:ba",0],
  ["labels:ab",0],["nest:abc",0],["nest:ab",0],["utf:😀",0],["utf:\ud800x",0],["utf:\udc00x",0],["utf:x😀",0],
  ["utf:ab",0],["utf:a",0],["utftext:😀",0],["utftext:\ud800x",0],["utftext:\udc00x",0],["utftext:x",0],
  ["recursive:x",0],["recursive:(x)",0],["recursive:(((x)))",0],["recursive:((x)",0],
  ["rollback:abx",0],["rollback:aby",0],["rollback:abz",0],["finite:",0],["finite:a",0],["undef:",0],["undef:a",0],
  ["scoped:ac",0],["scoped:bc",0],["scoped:cc",0],["",0],["unknown",0],
  ["x",1],["(x)",1],["((x))",1],["((x)",1],["",1],
  ["",2],["a",2],["b",2],["",3],["seq:ab",3]
];
for(const stem of ["seq:","choice:","text:","optional:","star:","repeat:","look:","rollback:","plk1:","plk2:"]){
  for(const tail of ["","a","b","ab","aa","abc","abx","aby","aaa"])corpus.push([stem+tail,0]);
}
for(const stem of ["class:","inverted:","ascii-fold:","unicode-fold:","single-astral:","astral-range:","unit:","codepoint:","any-unit:","any-scalar:","mixed-range:","negative-fold:","empty-class:","utf-capture:","paired-unit:","class-escape:"]){
  for(const tail of ["","a","b","A","C","d","2","3","\u0000","\n","é","K","ſ","ß","İ","ı","\ud800","\udc00","\ud83d\ude00","😁","🙏","🙐","😀A","😀d","\ud800x","\udc00\ud800","\ud7ff","\ue000","\uffff","\u{10ffff}","]","\\","-","^"])corpus.push([stem+tail,0]);
}
const unique=[...new Map(corpus.map(c=>[JSON.stringify(c),c])).values()];
const units=s=>"["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]";
function literal(v){
  if(v===undefined)return ".Undefined";
  if(v===null)return ".Null";
  if(typeof v==="string")return `.Text{units:${units(v)}}`;
  if(Array.isArray(v))return `.List{items:[${v.map(literal).join(",")}]}`;
  throw Error("unexpected Peggy result");
}
function project(v){
  if(v===undefined)return {kind:"undefined"};
  if(v===null)return {kind:"null"};
  if(typeof v==="string")return {kind:"text",units:Array.from({length:v.length},(_,i)=>v.charCodeAt(i))};
  if(Array.isArray(v))return {kind:"list",items:v.map(project)};
  throw Error("unexpected Peggy result");
}
const reference=[];
let accepted=0, rejected=0;
const cases=unique.map(([text,start])=>{
  const startRule=start===0?undefined:start===1?"nested":start===2?"empty":"start";
  let expected;
  try{const result=parser.parse(text,startRule===undefined?{}:{startRule});expected=`.Some(${literal(result)})`;accepted++;reference.push({units:Array.from({length:text.length},(_,i)=>text.charCodeAt(i)),start,accepted:true,value:project(result)})}
  catch(e){if(!(e instanceof parser.SyntaxError))throw e;expected=".None";rejected++;reference.push({units:Array.from({length:text.length},(_,i)=>text.charCodeAt(i)),start,accepted:false})}
  return `        Expected{input:${units(text)},start:${start}u8,value:${expected}},`;
});
const groups=[];
for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
const content="// Independent Peggy 5.1.1 native class value oracle.\nnamespace wood.examples.peg_class_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-class-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
for(const grammar of ["start=x:'a' x:'b'","start=return:'a'"])assert.throws(()=>p.generate(grammar));
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
if(process.argv[2]==="--corpus")console.log(JSON.stringify({peggy:p.VERSION,allowedStarts:["start","nested","empty"],cases:reference}));
else console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
