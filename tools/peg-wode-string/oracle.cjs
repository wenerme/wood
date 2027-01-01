// Development-only reference. Only the tracked action-free fixture is compiled.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const grammar=fs.readFileSync(path.join(__dirname,"capture.peggy"),"utf8");
// Only this reviewed, pinned fixture may execute in Peggy's trusted
// reference runner. External/user-supplied grammar code is not accepted.
assert.equal(require("node:crypto").createHash("sha256").update(grammar).digest("hex"),"27797e169534a9511aa553f87102ead964ca17b509ca70aaa35adcef21e61463");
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
const parser=p.generate(grammar,{allowedStartRules:["string","string_to_end","string_char","escape_char","hex_digit"]});
const corpus=[];
const startNames=["string","string_to_end","string_char","escape_char","hex_digit"];
const bodies=["", "abc", "\\n", "\\r", "\\t", "\\\\", "\\'", "\\\"", "\\/", "\\b", "\\f", "\\u0000", "\\u007f", "\\u00e9", "\\u4F60\\u597D", "\\uD83D\\uDE00", "\\ud800", "\\uDc00", "\\uFFFF", "\\u000", "\\u000g", "\\u{1F600}", "\\x41", "\\q", "\\", "a\\\\b", "a\\\"b", "line\nnext", "\u00e9", "\u4f60\u597d", "\ud83d\ude00", "\ud800", "\udc00", "\u0000", "\b", "\t", "\n", "\u000b", "\f", "\r", "\u001f", "\u007f", "\u0080", "a b c", "a\t\r\n"];
for(const body of bodies){
  corpus.push(['"'+body+'"',0],['"'+body,0],['"'+body,1],['"'+body+'"',1]);
}
for(let i=0;i<128;i++){
  const ch=String.fromCharCode(i);
  corpus.push(['"'+ch+'"',0],[ch,2]);
}
for(const ch of ["é","你","😀","\ud800","\udc00","\u0080","\uffff","ab","", "\u{10ffff}"])corpus.push([ch,2]);
for(const tail of ["'", "\"", "\\", "/", "b", "f", "n", "r", "t", "u0000", "u000A", "uFfFf", "ud800", "uDc00", "uD83D", "u", "u0", "u00", "u000", "u000g", "x41", "q", "", "u12345"])corpus.push(["\\"+tail,3]);
for(const ch of ["","0","1","9","a","f","A","F","g","G","z","Z","-"," ","😀","00","Ｆ"])corpus.push([ch,4]);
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
  const startRule=startNames[start];
  let expected;
  try{expected=`.Some(${literal(parser.parse(text,startRule===undefined?{}:{startRule}))})`;accepted++}
  catch(e){if(!(e instanceof parser.SyntaxError))throw e;expected=".None";rejected++}
  return `        Expected{input:${units(text)},start:${start}u8,value:${expected}},`;
});
const groups=[];
for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
const content="// Independent Peggy 5.1.1 native Wode quoted string oracle.\nnamespace wood.examples.peg_wode_string_generated\n"+
  "priv struct Expected{input:Vec<u16>,start:u8,value:Option<Capture>}\n"+
  groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.join("\n")+"\n]}\n").join("")+
  "priv fn expected_groups()->u64{"+groups.length+"u64}\n"+
  "priv fn expected_cases(group:u64)->Vec<Expected>{match group{\n"+
  groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),\n").join("")+
  "    _=>[],\n}}\n";
const output=path.resolve(__dirname,"../../examples/peg-wode-string-generated/expected.blood");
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
  // Additional long-input and late-failure cases are benchmark-only; never
  // alter the tracked 475-case upstream oracle.
  const long=[];
  for(const size of [32,128,512]){
    for(const body of ["a".repeat(size),"\\u0061".repeat(size/8)]){
      long.push(['"'+body+'"',0],['"'+body,0],['"'+body+'"x',0]);
    }
  }
  const projected=unique.concat(long).map(([text,start])=>{
    let row={units:Array.from({length:text.length},(_,i)=>text.charCodeAt(i)),start};
    try{let v=parser.parse(text,{startRule:startNames[start]});return {...row,accepted:true,value:project(v)};}
    catch(e){if(!(e instanceof parser.SyntaxError))throw e;return {...row,accepted:false};}
  });
  console.log(JSON.stringify({peggy:p.VERSION,allowedStarts:startNames,baseCount:unique.length,cases:projected}));
}else console.log(JSON.stringify({peggy:p.VERSION,cases:unique.length,accepted,rejected}));
