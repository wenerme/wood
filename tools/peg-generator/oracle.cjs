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
const parser = peggy.generate(grammar);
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
const cases = [...input].map(text => {
  let ok;
  try { parser.parse(text); ok=true; }
  catch(e) { if(!(e instanceof parser.SyntaxError)) throw e; ok=false; }
  return { units: Array.from({length:text.length},(_,i)=>text.charCodeAt(i)), ok };
});
const header = "// Golden recognition cases from pinned Peggy 5.1.1; no PEG runtime dependency.\nnamespace wood.examples.peg_generated\npriv struct OracleCase{units:Vec<u16>,accepted:bool}\npriv fn oracle_cases()->bool{\n    let cases:Vec<OracleCase> = [\n";
const output = header + cases.map(({units,ok}) => `        OracleCase{units:[${units.map(n=>n+"u16").join(",")}],accepted:${ok}},\n`).join("") +
  "    ]\n    for entry in cases {if recognize(entry.units)!=entry.accepted{return false}}\n    true\n}\n@export(\"wood_peg_generated_smoke\")\npub fn wood_peg_generated_smoke()->u32{if oracle_cases(){1u32}else{0u32}}\npub fn main()->u8{if oracle_cases(){0u8}else{1u8}}\n";
const destination = path.join(root,"examples/peg-generated/oracle.blood");
if(process.argv[2]==="--write") fs.writeFileSync(destination,output);
else assert.equal(fs.readFileSync(destination,"utf8"),output,"oracle drift");
console.log(JSON.stringify({version:peggy.VERSION,cases:cases.length,accepted:cases.filter(c=>c.ok).length,rejected:cases.filter(c=>!c.ok).length}));
