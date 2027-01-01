// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"a4bf48ce347d5a560306aac3df0133f5f7e55cc38c4c9a0006a2cb86c7131917");
const ast=p.parser.parse(grammar);
assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
const supported=new Set(["named","action","semantic_and","semantic_not","choice","sequence","literal","class","rule_ref","group","labeled","text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
function check(e){
  assert(supported.has(e.type),e.type);
  if(e.type==="literal"&&e.ignoreCase)assert(/^[\x00-\x7f]*$/.test(e.value));
  if(e.type==="repeated"){if(e.delimiter)check(e.delimiter);for(const b of [e.min,e.max])if(b)assert.equal(b.type,"constant")}
  for(const child of e.alternatives||e.elements||[])check(child);
  if(e.expression)check(e.expression);
}
for(const r of ast.rules)check(r.expression);
const names=["quoted_identifier","single_quoted_string","NestedLocal","NestedPredicate","NestedChoice"];
const parser=p.generate(grammar,{allowedStartRules:names});
const corpus=[];
for(const text of ["", "a", "abc", "a b", "a\nb", "a\tb", "\u00e9", "\u4f60\u597d", "\ud83d\ude00", "\ud800", "\udc00", "\u0000", "\u007f", "\u0080", "\"", "\"\"", "\"\"\"", "'", "''", "'''", "a\"b", "a\"\"b", "a'b", "a''b", "\\", "\\n", "\\u0000"]){
 corpus.push(['"'+text+'"',0],["'"+text+"'",1],['"'+text,0],["'"+text,1]);
}
for(let cp=0;cp<128;cp++){
 const ch=String.fromCharCode(cp);
 corpus.push(['"'+ch+'"',0],["'"+ch+"'",1]);
}
for(const text of ["","(a)","(b)","(z)","(a)(b)","(a)(z)","(z)(a)","(a)(b)(c)","(a)(","(a)b","(A)","(aa)","()","a","(a)(a)(a)"]){
 for(const start of [2,3])corpus.push([text,start]);
}
for(const text of ["","a","b","ab","ba","aa","c"])corpus.push([text,4]);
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
  const startRule=names[start];
  let expected;
  try{expected=`.Some(${literal(parser.parse(text,{startRule}))})`;accepted++}
  catch(e){if(!(e instanceof parser.SyntaxError))throw e;expected=".None";rejected++}
  return `        Expected{input:${units(text)},start:${start}u8,value:${expected}},`;
});
const groups=[];
for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
const content="// Independent Peggy 5.1.1 native Wode PostgreSQL nested action oracle.\nnamespace wood.examples.peg_wode_nested_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-nested-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);

// Fixed reviewed lexical boundary probes: the currently captured outer
// label is not visible inside its child, but earlier outer labels are.
// The second grammar is intentionally outside Wood's admitted subset.
assert.deepEqual(p.generate("start=items:('a' { return typeof items; })* { return items; }").parse("a"),["undefined"]);
assert.deepEqual(p.generate("start=before:'x' items:('a' { return before; })* { return items; }").parse("xa"),["x"]);
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
