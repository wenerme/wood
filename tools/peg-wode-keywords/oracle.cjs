// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"696f5587044213435dba47f7e1f03880a57f187360f9a3b1f1f92c9e8326748c");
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
const names=["CURRENT_DATE_TIME","Q_SELECT","Q_WITH","Q_RECURSIVE","Q_MATERIALIZED","Q_NOT","Q_AND","Q_BETWEEN","Q_FROM","Q_WHERE","Q_GROUP","Q_HAVING","Q_AS","Q_BY","Q_DISTINCT","Q_ALL","pattern_operator","LiteralK","LiteralS","LiteralI","LiteralPair","LiteralEmpty","LiteralControl","Offset","SelectPrefix","PatternPrefix","DatePrefix"];
const parser=p.generate(grammar,{allowedStartRules:names});
const corpus=[];
const alternating=s=>Array.from(s,(ch,i)=>i%2?ch.toLowerCase():ch.toUpperCase()).join("");
for(const keyword of ["CURRENT_DATE","CURRENT_TIMESTAMP","CURRENT_TIME"]){
 for(const text of [keyword,keyword.toLowerCase(),alternating(keyword),keyword+"!",keyword+"a",keyword+"$",keyword+"_",keyword+"😀",keyword.replace("I","İ"),keyword.replace("I","ı"),"CURRENT",""])corpus.push([text,0]);
}
for(let start=1;start<=15;start++){
 const keyword=names[start].slice(2);
 for(const text of [keyword,keyword.toLowerCase(),alternating(keyword),keyword+"!",keyword+"X",keyword+"_",keyword+"$",keyword+"😀",keyword+"K",keyword.replaceAll("S","ſ"),keyword.replaceAll("I","İ"),keyword.replaceAll("I","ı"),keyword.slice(0,-1),""])corpus.push([text,start]);
}
for(const text of ["LIKE","like","LiKe","liKe","LIKE","liKE","GLOB","glob","REGEXP","regexp","MATCH","match","liKe!","liKe_","lıke","lİke","liKe😀","lik",""])corpus.push([text,16]);
for(let cp=0;cp<128;cp++)for(const start of [17,18,19])corpus.push([String.fromCharCode(cp),start]);
for(const start of [17,18,19,20,21,22,23])for(const text of ["","K","ſ","İ","ı","é","𐐀","𐐨","😀","\ud800","\udc00","kS","KS","KS","kſ","Kſ","😀k","😀K","😀K","😀ſ","\u0000"])corpus.push([text,start]);
for(const text of ["select","SeLeCt!","selecta","select_","select$","select😀","selectK","select\u0080","ſelect!","select /*comment",""])corpus.push([text,24]);
for(const text of ["like","liKe!","liKe_","liKe😀","match rest","MATCH!","lİke!",""])corpus.push([text,25]);
for(const text of ["current_date","current_date!","current_datex","current_timestamp rest","current_time😀","CURRENT_TIME!",""])corpus.push([text,26]);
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
const content="// Independent Peggy 5.1.1 native Wode keyword ASCII insensitive literal oracle.\nnamespace wood.examples.peg_wode_keywords_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-keywords-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);

if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
