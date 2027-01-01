// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"4956adaef0c09aa01efc39da6b3ca894d2d635936362230564180c9efd50f8ea");
const init=fs.readFileSync(path.join(__dirname,"reference_init.peggy"),"utf8");
assert.equal(require("node:crypto").createHash("sha256").update(init).digest("hex"),"c39897ee06bcfc6e5b9fc3a613a8187445de3ec92c6b706817e9b07fb5693796");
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
const parser=p.generate(reference,{allowedStartRules:["Main","GroupMain","NegMain","Fallback","ItemBoundary","GroupItemBoundary","NegBoundary"]});
const names=["Main","GroupMain","NegMain","Fallback","ItemBoundary","GroupItemBoundary","NegBoundary"];
const corpus=[];
for(const text of ["","a","foo","foo bar","foo  bar","foo\tbar","foo\nbar","foo\r\nbar","foo/*comment","foo/*","foo)","foo!","foo/bar","foo1","foo(", "foo😀","(foo)","(foo)bar","(foo)!","(foo)/*comment","(foo))","(foo) ","(foo)\tbar","(foo)1","(foo)😀","(foo)(", "(foo","()x","(a)b","(a)(b)","(a) b","foo  ","foo\n","foo/*x","A","(A)"]){
  for(const start of [0,1,3,4,5])corpus.push([text,start]);
}
for(const text of ["foo!k","foo!p","(foo)!k","(foo)!p","foo!kx","(foo)!px","(foo)!","foo!","foo","(foo)","foo!!k","(foo)!!p","a!k","(a)!p","foo!k suffix","(foo)!p suffix","foo!k😀","(foo)!p😀"]){
  for(const start of [2,6])corpus.push([text,start]);
}
const unique=[...new Map(corpus.map(c=>[JSON.stringify(c),c])).values()];
const units=s=>"["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]";
// Normalize exactly the reduced reference expression variants, not
// arbitrary JS objects. The original Wode closed(e) helper is unchanged.
function normalize(v){
  if(v&&typeof v==="object"&&!Array.isArray(v)){
    assert.deepEqual(Object.keys(v).sort(),["type","value"]);
    assert(["keyword","parentheses"].includes(v.type));assert.equal(typeof v.value,"string");
    return [v.type,v.value];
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
const content="// Independent Peggy 5.1.1 native Wode inherited lexical predicate oracle.\nnamespace wood.examples.peg_wode_boundary_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-boundary-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
if(process.argv[2]==="--corpus"){
  function project(v){
    if(v===undefined)return {kind:"undefined"};
    if(v===null)return {kind:"null"};
    if(typeof v==="number"){assert(Number.isSafeInteger(v));return {kind:"integer",value:v};}
    if(typeof v==="string")return {kind:"text",units:Array.from({length:v.length},(_,i)=>v.charCodeAt(i))};
    if(Array.isArray(v))return {kind:"list",items:v.map(project)};
    throw Error("unexpected projection");
  }
  const projected=unique.map(([text,start])=>{
    let row={units:Array.from({length:text.length},(_,i)=>text.charCodeAt(i)),start};
    try{let v=parser.parse(text,{startRule:names[start]});return {...row,accepted:true,value:project(normalize(v))};}
    catch(e){if(!(e instanceof parser.SyntaxError))throw e;return {...row,accepted:false};}
  });
  console.log(JSON.stringify({peggy:p.VERSION,allowedStarts:names,cases:projected}));
}else console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
