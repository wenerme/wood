// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"6be02402fe29d269607efdb9b7bee6caaf2e38272ceca5dc3561a75dc4a09881");
const init=fs.readFileSync(path.join(__dirname,"reference_init.peggy"),"utf8");
assert.equal(require("node:crypto").createHash("sha256").update(init).digest("hex"),"d2c9180bc6300894dc5f40d83ee7a9c1fc86efe397eb6800974f69edbf91d657");
const reference=init+grammar;
const ast=p.parser.parse(reference);
assert(ast.initializer);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
const supported=new Set(["named","action","semantic_and","semantic_not","choice","sequence","literal","class","rule_ref","group","labeled","text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
function check(e){
  assert(supported.has(e.type),e.type);
  if(e.type==="literal")assert(!e.ignoreCase);
  if(e.type==="repeated"){if(e.delimiter)check(e.delimiter);for(const b of [e.min,e.max])if(b)assert.equal(b.type,"constant")}
  for(const child of e.alternatives||e.elements||[])check(child);
  if(e.expression)check(e.expression);
}
for(const r of ast.rules)check(r.expression);
const names=["Main","Items","Item","GroupItems","GroupItem","EmptyGroup","Comment","Expr"];
const parser=p.generate(reference,{allowedStartRules:names});
const corpus=[];
for(const text of ["", " ", "\t\r\n", "foo", "foo bar", "foo  bar", "foo!", "foo/*x*/bar", "/* x */foo", "foo/*x*/", "/*x*//*y*/", "/* */", "/**/", "/*unclosed", "foo)bar", ")foo", ")", "))", "()", "( )", "(( ))", "(", "(( ", "()foo", "(foo)bar", "(foo)!", "(foo)/*c*/bar", "(foo)", "(foo bar)", "(a)(b)", "(a) b", "A", "Foo", "foo-Bar", "foo:bar", "-foo", "@me", "a OR b", "a AND b", "NOT a", "((a))", "(A)", "\u0000", "\ud83d\ude00", "\u4e2d\u6587", "\ud800", "\udc00", "foo\u0000bar"]){
 for(let start=0;start<=5;start++)corpus.push([text,start]);
}
const trim=[9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279];
const trimActual=[];
for(let cp=0;cp<=0x10ffff;cp++)if(String.fromCodePoint(cp).trim()==="")trimActual.push(cp);
assert.deepEqual(trimActual,trim);
for(const cp of [...trim,0,8,14,127,133,6158,8203,12287,65278,0xd800,0xdc00,0x1f600]){
 const unit=String.fromCodePoint(cp);
 for(const text of ["/*"+unit+"x"+unit+"*/","/*"+unit+"*/","/* "+unit+"x "+unit+" */"]){
  corpus.push([text,0],[text,6]);
 }
}
for(const text of ["","/","/*","/*x","/*x*/","/**/","/*a*/tail","/*a*b*/","/*a/*b*/","/*\ud800*/","/*😀*/"])corpus.push([text,6]);
for(const text of ["","foo","(foo)","foo!","Foo","(foo bar)","(a)(b)","(A)","(foo","()"])corpus.push([text,7]);
const unique=[...new Map(corpus.map(c=>[JSON.stringify(c),c])).values()];
const units=s=>"["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]";
// Normalize only the actual/reduced keyword, comment and parentheses
// objects in this fixture. Capture arrays remain arrays; no generic JS
// object lowering or arbitrary truthiness claim.
function normalize(v){
 if(v&&typeof v==="object"&&!Array.isArray(v)){
  assert.deepEqual(Object.keys(v).sort(),["type","value"]);
  assert(["keyword","comment","parentheses"].includes(v.type));
  if(v.type==="parentheses")assert(Array.isArray(v.value));
  else assert.equal(typeof v.value,"string");
  return [v.type,normalize(v.value)];
 }
 if(Array.isArray(v))return v.map(normalize);
 return v;
}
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
  const startRule=names[start];
  let expected;
  try{expected=`.Some(${literal(normalize(parser.parse(text,{startRule})))})`;accepted++}
  catch(e){if(!(e instanceof parser.SyntaxError))throw e;expected=".None";rejected++}
  return `        Expected{input:${units(text)},start:${start}u8,value:${expected}},`;
});
const groups=[];
for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
const content="// Independent Peggy 5.1.1 native Wode full Search Main rule closure oracle.\nnamespace wood.examples.peg_wode_search_main_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-search-main-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
