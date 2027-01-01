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
  if(e.type==="repeated"){if(e.delimiter)check(e.delimiter);for(const b of [e.min,e.max])if(b)assert.equal(b.type,"constant")}
  for(const child of e.alternatives||e.elements||[])check(child);
  if(e.expression)check(e.expression);
}
for(const r of ast.rules)check(r.expression);
const parser=p.generate(grammar,{allowedStartRules:["start","nested","empty"]});
const corpus=[
  ["",0],["unknown",0],["x",1],["(x)",1],["((x))",1],["((x)",1],
  ["",2],["a",2],["a,a",2],["a,",2],["a,a,a",2],["",3],["range:a,a",3]
];
for(const stem of ["text:","exact:","range:","lower:","upper:","unbound:","zero:","rollback:","partial:","minrollback:","maxstop:","greedy:","nullable-item:","nullable-delim:","empty-delim:","finite-zero:","pred-delim:","pluck:","complex:","unicode:","labels:","delim-pluck:"]){
  for(const tail of ["","a","aa","aaa","b",",",",,","a,",",a","a,a","a,a,","a,a,a","a,a,a,a","a,,a","a,b","a,:a","a,:","a, a","ab","ab,ab","ab, ab","ab,","ab,ab,ab","😀","😀;😀","😀;😀;😀","😀;","\ud800","😀,😀"])corpus.push([stem+tail,0]);
}
corpus.push(["unbound:"+Array.from({length:128},()=>"a").join(","),0],["nullable-item:"+",".repeat(128),0]);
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
const content="// Independent Peggy 5.1.1 native delimited repetition value oracle.\nnamespace wood.examples.peg_delimited_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-delimited-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
for(const grammar of ["start=x:'a' x:'b'","start=return:'a'","start=''|..,''|","start='a'|0,','|","start=x:'a' ('b'|2,x:','|)"])assert.throws(()=>p.generate(grammar));
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
if(process.argv[2]==="--corpus")console.log(JSON.stringify({peggy:p.VERSION,allowedStarts:["start","nested","empty"],cases:reference}));
else console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
