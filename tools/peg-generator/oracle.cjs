// Optional development oracle; only the tracked action-free fixture is used.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const peggy = require(process.env.PEGGY_MODULE || "peggy");
assert.equal(peggy.VERSION, "5.1.1");
const root = path.resolve(__dirname, "../..");
const grammar = fs.readFileSync(path.join(__dirname,"action-free.peggy"),"utf8");
// Validate the trusted fixture against an explicit action-free node set
// before calling Peggy generate. No arbitrary input or user grammar here.
const ast = peggy.parser.parse(grammar);
const permitted = new Set(["choice","sequence","literal","rule_ref","group","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
assert.equal(ast.initializer, null);
assert.equal(ast.topLevelInitializer, null);
assert.equal(ast.imports.length, 0);
function check(expr) {
  assert(permitted.has(expr.type), `unsupported ${expr.type}`);
  if (expr.type === "repeated") {
    assert(!expr.delimiter);
    for (const b of [expr.min, expr.max]) if (b) assert.equal(b.type,"constant");
  }
  if (expr.type === "literal") assert(!expr.ignoreCase);
  for (const child of expr.alternatives || expr.elements || []) check(child);
  if (expr.expression) check(expr.expression);
}
for (const rule of ast.rules) check(rule.expression);
const allowedStarts = ["nested","start"];
const parser = peggy.generate(grammar,{allowedStartRules:allowedStarts});
const input = new Set(["", "x", "ordered:ac", "ordered:abc", "rollback:abx", "rollback:abc", "rollback:ab", "repeat:xx", "repeat:xxxxy", "repeat:xxxxx", "look:abx", "look:acx", "look:ab", "rec:x", "rec:((((x))))", "rec:(x", "rec:(x))", "utf:😀x", "utf:😀😀", "utf:😀\ud800", "utf:😀", "finite:", "finite:x", "star:q", "star:zzqq", "star:z"]);
for (const prefix of ["ordered:","rollback:","repeat:","look:","rec:","star:"]) {
  const alphabet = prefix === "rec:" ? ["(",")","x"] : prefix === "repeat:" ? ["x","y"] : prefix === "star:" ? ["z","q"] : ["a","b","c","x"];
  const max = prefix === "rec:" ? 4 : 3;
  function enumerate(s,n) {
    input.add(prefix+s);
    if(n>0) for(const c of alphabet) enumerate(s+c,n-1);
  }
  enumerate("",max);
}
const entries = [...input].map(text=>({text,start:"start"}));
for (const text of ["x","(x)","((((x))))","rec:(x)","ordered:ac","","(x","(x))"]) {
  entries.push({text,start:null},{text,start:"nested"});
}
const cases = entries.map(({text,start}) => {
  let ok;
  try { parser.parse(text,start===null?{}:{startRule:start}); ok=true; }
  catch(e) { if(!(e instanceof parser.SyntaxError)) throw e; ok=false; }
  return { units: Array.from({length:text.length},(_,i)=>text.charCodeAt(i)), ok, start:start===null?0:start==="start"?1:2 };
});
const header = "// Golden recognition cases from pinned Peggy 5.1.1; no PEG runtime dependency.\nnamespace wood.examples.peg_generated\npriv struct OracleCase{units:Vec<u16>,accepted:bool,start:u8}\npriv fn oracle_cases()->bool{\n    let cases:Vec<OracleCase> = [\n";
const output = header + cases.map(({units,ok,start}) => `        OracleCase{units:[${units.map(n=>n+"u16").join(",")}],accepted:${ok},start:${start}u8},\n`).join("") +
  "    ]\n    for entry in cases {let name:Option<Vec<u16>> = if entry.start==0u8{.None}else if entry.start==1u8{.Some([115u16,116u16,97u16,114u16,116u16])}else{.Some([110u16,101u16,115u16,116u16,101u16,100u16])};let result:Option<bool> = try recognize_with(entry.units,name,RecognitionLimits.defaults());if result!=.Some(entry.accepted){return false}}\n    true\n}\n@export(\"wood_peg_generated_smoke\")\npub fn wood_peg_generated_smoke()->u32{if oracle_cases()&&resource_cases(){1u32}else{0u32}}\npub fn main()->u8{if oracle_cases()&&resource_cases(){0u8}else{1u8}}\n";
for (const startRule of ["unknown","not_allowed"]) {
  assert.throws(()=>parser.parse("x",{startRule}), /Can't start parsing from rule/);
}
const defaultFixture = fs.readFileSync(path.join(__dirname,"default-only.peggy"),"utf8");
const defaultAst=peggy.parser.parse(defaultFixture);
assert.equal(defaultAst.initializer,null); assert.equal(defaultAst.topLevelInitializer,null); assert.equal(defaultAst.imports.length,0);
for(const rule of defaultAst.rules) check(rule.expression);
const defaultParser=peggy.generate(defaultFixture);
assert.doesNotThrow(()=>defaultParser.parse("a"));
assert.throws(()=>defaultParser.parse("b"),defaultParser.SyntaxError);
assert.throws(()=>defaultParser.parse("b",{startRule:"second"}),/Can't start parsing from rule/);
const destination = path.join(root,"examples/peg-generated/oracle.blood");
if(process.argv[2]==="--write") fs.writeFileSync(destination,output);
else assert.equal(fs.readFileSync(destination,"utf8"),output,"oracle drift");
if(process.argv[2]==="--corpus"){console.log(JSON.stringify({version:peggy.VERSION,allowedStarts,cases}));}
else console.log(JSON.stringify({version:peggy.VERSION,cases:cases.length,accepted:cases.filter(c=>c.ok).length,rejected:cases.filter(c=>!c.ok).length}));
