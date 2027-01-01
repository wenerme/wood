// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"bd61138a7032b998a6e1c08709b7f63c1f0ef37fae4ea696326c583730234060");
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
const parser=p.generate(grammar,{allowedStartRules:["OrExpr","AndExpr","NotExpr","LocalMulti","LocalOptional","LocalGroup"]});
const names=["OrExpr","AndExpr","NotExpr","LocalMulti","LocalOptional","LocalGroup"];
const corpus=[];
for(const text of ["","a","abc","a OR b","a AND b","a AND b OR c","a OR b AND c","a OR b OR c","a AND b AND c","a OR b AND c OR d","a AND b OR c AND d","a OR","a AND","OR a","AND a","a ORb","a ANDb","a OR b!","a or b","a and b","a  OR  b","a\tOR\nb","a\rAND\tb"," a","a ","a  OR b ","(a OR b)","NOT a","a|b","aORb","aANDb","a OR  b AND c","a OR b AND c AND d OR e"]){
 for(let start=0;start<3;start++)corpus.push([text,start]);
}
for(const op1 of [" OR "," AND "])for(const op2 of [" OR "," AND "])for(const a of ["a","aa"])for(const b of ["b","bb"])for(const c of ["c","cc"])corpus.push([a+op1+b+op2+c,0]);
for(const text of ["",",ab",",ab,ab",",ab,ab,ab",",a",",b",",abc",",ab,",",ab,ac","ab",",",",,ab",",x",",xx","x",",x,x","a","b","abc"])for(let start=3;start<6;start++)corpus.push([text,start]);
const unique=[...new Map(corpus.map(c=>[JSON.stringify(c),c])).values()];
const units=s=>"["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]";
// Only the known Wode logical object is lowered to an explicit tagged
// native list. This is not a general JS object representation.
function normalize(v){
  if(v&&typeof v==="object"&&!Array.isArray(v)){
    assert.deepEqual(Object.keys(v).sort(),["operator","type","value"]);
    assert.equal(v.type,"logical");assert(["or","and"].includes(v.operator));assert(Array.isArray(v.value)&&v.value.length>1);
    return ["logical",v.operator,v.value.map(normalize)];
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
const content="// Independent Peggy 5.1.1 native Wode logical rule local pluck oracle.\nnamespace wood.examples.peg_wode_logic_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-logic-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
assert.throws(()=>p.generate("start=@'a' { return 0; }"),/cannot be used with an action block/);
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
