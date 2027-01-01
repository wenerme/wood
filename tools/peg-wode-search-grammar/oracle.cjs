// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"24e85f6b002abbe999b02b299317cee636a37d5f4274fe69b076983c49ac6464");
const init=fs.readFileSync(path.join(__dirname,"reference_init.peggy"),"utf8");
assert.equal(require("node:crypto").createHash("sha256").update(init).digest("hex"),"f293c1efc9d1a8a48c3ca7b90a91089c8c678418d5c89a815d12eddb93813a78");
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
const names=["Main", "Items", "Item", "GroupItems", "GroupItem", "EmptyGroup", "Comment", "Expr", "OrExpr", "AndExpr", "NotExpr", "ParenthesesExpr", "ComparisonExpr", "KeywordExpr", "keyword", "bare_part", "delimiter", "string", "string_to_end", "escape_char", "hex_digit","field","range","range_end","mention","value","interval_value","interval_end","date","number","ident"];
const parser=p.generate(reference,{allowedStartRules:names});
const corpus=[];
const mainCases=["", " ", "\t\r\n", "hello", "hello world", "hello \"exact phrase\" -excluded", "a OR b AND NOT c", "a AND b OR c", "NOT (a OR b)", "NOT(a)", "NOT NOT a", "a OR (b)c", "(a OR b)c", "NOT(a)b", "a AND (b OR c)d", "a OR b", "a AND b", "a OR b OR c", "a AND b AND c", "a OR b AND c OR d", "a AND b OR c AND d", "a or b", "a and b", "not a", "NOTx", "NOT", "OR", "AND", "a OR", "a AND", "a ORb", "a ANDb", "a  OR  b", "a\tOR\nb", "a\rAND\tb", "A AND B", "(a OR b) c", "(a b)", "(a(b))", "(a)(b)", "(a", "(a OR", "(", "(( ", "((a", "()", "( ( ) )", ")foo", "foo)bar", "))", "a ) b", "-foo", "-", "--foo", "+foo", "\"\"", "\"quoted\"", "-\"quoted\"", "\"unterminated", "-\"unterminated", "\"quote \\\"inside\\\"\"", "\"a\\n b\"", "\"\\u4F60\\u597D\"", "\"\\uD83D\\uDE00\"", "\"\\ud800\"", "\"\\q\"", "f(x)", "f(a,b)", "foo(bar baz)", "a(b)c", "a()", "foo/*x*/bar", "/* x */foo", "foo/*x*/", "/*x*//*y*/", "/* */", "/**/", "/*unclosed", "/* nested /* comment */ bar", "/*\ufeffx\ufeff*/", "foo/bar", "foo!", "foo-Bar", "foo:bar", "is:open label:bug-fix", "size:>=10", "score:[1,10)", "owner:@me", "@AI:\"where is my car\"", "foo OR is:open", "a@b.com", "1.2.3", "2024-01-01", "\u0000", "\ud83d\ude00", "\u4e2d\u6587", "\ud800", "\udc00", "foo\u0000bar", "\u00a0foo", "-\u4f60\u597d", "\"\ud83d\ude00\"", "a\n b", "foo  ", "foo\n", "(a)/*c*/b", "not(a)", "NOT (a) OR b", "NOT (a OR b)c", "a OR NOT(b)c"];
for(const text of mainCases)corpus.push([text,0]);
for(const a of ["a","b","-x",'"q"',"(a)","NOT b"])for(const b of ["c","-y",'"z"',"(d)","NOT e"])for(const op of [" AND "," OR "," "])corpus.push([a+op+b,0]);
for(const text of ["","a","a b","a OR b","a AND b","a OR b AND NOT c","(a OR b)","(a OR b)c","NOT (a OR b)","NOT(a)","NOT NOT a","a OR","foo/*x*/bar","-foo",'"quoted"', '-"quoted"', '"unterminated', "foo:bar","(a","()","a)","(a)(b)"]){
 for(const start of [7,8,9,10,11,12,13])corpus.push([text,start]);
}
for(const text of ["","foo","foo bar","foo!","foo/*x*/bar","/*x*/","/*x*/tail","foo)",")","()","(","(( ))","(a)","(a)b","a ) b","a OR b","NOT(a)"]){
 for(const start of [1,2,3,4,5])corpus.push([text,start]);
}
for(const text of ["", "foo", "f(x)", "f(a,b)", "f(a b)", "-foo", "-", "--foo", "foo:bar", "foo/*x*/", "/*x*/", "\"a\"", "(a)", "a)b", "a b"])for(const start of [14,15])corpus.push([text,start]);
for(const text of [""," ","\t",")","/*","/","x","😀"])corpus.push([text,16]);
for(const text of ["", "\"a\"", "\"a\\\"b\"", "\"unterminated", "\"\\uD800\"", "\"\\uD83D\\uDE00\"", "\"\\q\"", "\"\\n\"", "\"\ud83d\ude00\""])for(const start of [17,18])corpus.push([text,start]);
for(const text of ["", "\\\\", "\\n", "\\u0000", "\\uD800", "\\u000g", "\\q", "a"])corpus.push([text,19]);
for(const text of ["","0","9","a","F","g","Ｇ"])corpus.push([text,20]);
const trim=[9,10,11,12,13,32,160,5760,8192,8193,8194,8195,8196,8197,8198,8199,8200,8201,8202,8232,8233,8239,8287,12288,65279];
const trimActual=[];
for(let cp=0;cp<=0x10ffff;cp++)if(String.fromCodePoint(cp).trim()==="")trimActual.push(cp);
assert.deepEqual(trimActual,trim);
for(const cp of [...trim,0,8,14,127,133,6158,8203,12287,65278,0xd800,0xdc00,0x1f600]){
 const unit=String.fromCodePoint(cp);
 const text="/*"+unit+"x"+unit+"*/";
 corpus.push([text,0],[text,6]);
}
// Independently recorded actual Wode test expectations for this subset.
const wodeCases=JSON.parse(fs.readFileSync(path.join(__dirname,"wode-test-cases.json"),"utf8"));
assert.equal(wodeCases.commit,"52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d");
for(const c of wodeCases.cases){
 assert.deepEqual(normalize(parser.parse(c.input,{startRule:"Main"})),c.expected,"upstream Wode test expectation: "+JSON.stringify(c.input));
 corpus.push([c.input,0]);
}
for(const modifier of ["","-","+"])for(const field of ["a","owner","a.b","_x"])for(const [operator,value] of [[":","hello"],[":=",'"a b"'],[":!=","@me"],[":>","10"],[":>=","10"],[":<","2"],[":<=","2"],[":","1..2"],[":",'""'],[":","@me"]])for(const start of [0,12])corpus.push([modifier+field+operator+value,start]);
for(const text of ["@AI:\"x\"", "-@AI:\"x\"", "+@AI:\"x\"", "@AI:\"unterminated", "@AI:x", "a:", "a:>", "a:>=10", "a:!=@me", "a:=@me", "a:@me", "a:foo bar", "a:\"x y\"", "-a:1..2", "x OR a:open", "NOT(a:open)b"])for(const start of [0,12])corpus.push([text,start]);
// Actual full grammar value, range, date and numeric branches.
for(const text of ["a","a.b","_x","a1.b2","a.",".a","a..b","1a","a-b","中文",""])for(const start of [21,30])corpus.push([text,start]);
for(const text of ["1..2", "*..1", "1.5..*", "*..*", "2024-01-01..2024-02-01", "a..b", "\"1.\"..2", "1..", "..1", "[1,2]", "[1, 2 )", "(,3]", "[,]", "(,)", "[1,]", "[a,b]", "[\"a,b\",z]", "[x,\"]\"]", "[1,2", "[1,2}", "[\"\",x]", "x..y..z"])for(const start of [0,22])corpus.push([start===0?"a:"+text:text,start]);
for(const text of ["*", "1", "-0", "1.2", "1e999", "a", "\"a\"", "\"*\"", "2024-01-01", "a..b", "a,b", "a)", "x y", ""])for(const start of [23,25,26])corpus.push([text,start]);
for(const text of ["@me","@x.com","@_x","@123","@x","@","me"])corpus.push([text,24],[text,25]);
for(const text of [" ",",","]",")","	","x",""])corpus.push([text,27]);
for(const text of ["2024-01-01","2024-1-2","0000-00-00","2024-12-99","2024-01-01T10:00","2024-01-01T09:00:00+8:00","2024-01-01T09:00:00-08:5","2024-01-01T09:00:00+8:5","2024-01-01T09:00:00+0800","2024-01-01T10:00Z","2024-01-01T10:00:00.123456789-0800","2024-01-01T","2024-1-2T1:2:3.4Z","2024-01","x"])for(const start of [0,28,25])corpus.push([start===0?"d:"+text:text,start]);
for(const text of ["0","-0","00","00001","-0000","0.0","-0.000","1","-1","0.1","0.2","0.3",".5","-.5","1e0","1e+1","1E-1","1e999999","-1e999999","1e-999999","-1e-999999","1e309","1e308","1.7976931348623157e308","1.7976931348623158e308","1.7976931348623159e308","2.2250738585072014e-308","5e-324","2e-324","2.4703282292062327e-324","2.4703282292062328e-324","9007199254740991","9007199254740992","9007199254740993","9007199254740995","1.00000000000000011102230246251565404236316680908203125","1.00000000000000011102230246251565404236316680908203126","1.","+1","1.2.3","1e","NaN","Infinity","-", "", "1e+" ,"1"+"0".repeat(128)+"e-128"])for(const start of [0,29,25,26])corpus.push([start===0?"n:"+text:text,start]);

const completeGoldens=require("./full-test-cases.json");
assert.equal(completeGoldens.commit,wodeCases.commit);assert.equal(completeGoldens.blob,wodeCases.blob);
function restore(v){if(Array.isArray(v))return v.map(restore);if(v&&typeof v==="object"){assert.deepEqual(v,{undefined:true});return undefined}return v}
for(const c of completeGoldens.cases){
 assert.deepEqual(normalize(parser.parse(c.input,{startRule:"Main"})),restore(c.expected),"upstream full rule golden "+JSON.stringify(c.input));
 corpus.push([c.input,0])
}
const unique=[...new Map(corpus.map(c=>[JSON.stringify(c),c])).values()];
const comparisonGolden=JSON.parse(fs.readFileSync(path.join(__dirname,"comparison-test-cases.json"),"utf8"));
assert.equal(comparisonGolden.commit,wodeCases.commit);assert.equal(comparisonGolden.blob,wodeCases.blob);
for(const c of comparisonGolden.cases){
 assert(unique.some(([text,start])=>text===c.input&&start===0),"comparison golden must be covered");
 assert.deepEqual(normalize(parser.parse(c.input,{startRule:"Main"})),c.expected,"upstream comparison: "+JSON.stringify(c.input));
}
const units=s=>"["+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+"u16").join(",")+"]";
// Normalize exact known Search AST shapes. Optional flags preserve
// presence, and no unknown object fields are accepted or discarded.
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
const content="// Independent Peggy 5.1.1 native integrated Wode Search boolean keyword subset oracle.\nnamespace wood.examples.peg_wode_search_grammar_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-search-grammar-generated/expected.blood");
assert.throws(()=>parser.parse("x",{startRule:"unknown"}),/Can't start parsing from rule/);
if(process.argv[2]==="--write")fs.writeFileSync(output,content);
else assert.equal(fs.readFileSync(output,"utf8"),content,"capture oracle drift");
if(process.argv[2]==="--corpus"){
  // Reuse the reviewed grammar and exact canonical oracle above. The
  // additional workload is benchmark-only and must independently pass
  // exact native/WASM preflight before it can be timed.
  function project(v){
    if(v===undefined)return {kind:"undefined"};
    if(v===null)return {kind:"null"};
    if(typeof v==="number"){assert(Number.isSafeInteger(v));return {kind:"integer",value:v};}
    if(typeof v==="string")return {kind:"text",units:Array.from({length:v.length},(_,i)=>v.charCodeAt(i))};
    if(Array.isArray(v))return {kind:"list",items:v.map(project)};
    throw Error("unexpected projection");
  }
  function row(text,start,group){
    const out={units:Array.from({length:text.length},(_,i)=>text.charCodeAt(i)),start};
    if(group)out.benchmarkGroup=group;
    try{return {...out,accepted:true,value:project(normalize(parser.parse(text,{startRule:names[start]})))};}
    catch(e){if(!(e instanceof parser.SyntaxError))throw e;return {...out,accepted:false};}
  }
  const projected=unique.map(([text,start])=>row(text,start));
  const goldens=[...new Set([...wodeCases.cases,...completeGoldens.cases,...comparisonGolden.cases].map(c=>c.input))];
  assert.equal(goldens.length,75);
  const goldenIndices=goldens.map(input=>unique.findIndex(([text,start])=>text===input&&start===0));
  assert(goldenIndices.every(i=>i>=0&&projected[i].accepted));assert.equal(new Set(goldenIndices).size,75);
  const realistic=[
    'status:open AND owner:@me OR project:"wood api"',
    'NOT (archived:true OR severity:low) score:[1,10)',
    'created:>=2024-01-01 updated:<2025-02-01T09:30Z tag:"schema first"',
    '/* triage */ -owner:@me +label:"needs review" @AI:"find pending items"',
    Array.from({length:8},(_,i)=>'score:>='+i+' owner:@me').join(' OR '),
    Array.from({length:24},(_,i)=>'(status:open AND score:['+i+','+(i+10)+'))').join(' OR ')
  ];
  const extension=realistic.map(text=>row(text,0,"realistic_main"));
  // Strict start rules have real late errors; Main is lenient and must not
  // be mislabeled as rejecting malformed strict subrule input.
  for(const size of [32,128,512]){
    const number="2"+"0".repeat(size)+"e-"+size;
    const quoted='"'+"a".repeat(size)+'"';
    extension.push(row(number,29,"long_accepted"),row(number+"x",29,"late_rejected"));
    extension.push(row(quoted,17,"long_accepted"),row(quoted+"x",17,"late_rejected"));
  }
  assert.equal(extension.length,18);
  assert(extension.every(c=>c.accepted===(c.benchmarkGroup!=="late_rejected")));
  const keys=new Set(projected.map(c=>JSON.stringify([c.units,c.start])));
  for(const c of extension){const key=JSON.stringify([c.units,c.start]);assert(!keys.has(key));keys.add(key);}
  const hash=file=>require("node:crypto").createHash("sha256").update(fs.readFileSync(path.join(__dirname,file))).digest("hex");
  console.log(JSON.stringify({peggy:p.VERSION,allowedStarts:names,baseCount:projected.length,
    cases:projected.concat(extension),upstreamGoldens:{count:75,indices:goldenIndices,
      sourceBlob:wodeCases.blob,sourceCommit:wodeCases.commit,
      fixtureSha256:hash("wode-test-cases.json"),fullFixtureSha256:hash("full-test-cases.json"),
      comparisonFixtureSha256:hash("comparison-test-cases.json")}}));
}else console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected,wodeTests:wodeCases.cases.length,comparisonGoldens:comparisonGolden.cases.length,fullGoldens:completeGoldens.cases.length}));
