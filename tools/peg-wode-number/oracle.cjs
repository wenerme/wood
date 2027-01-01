// Trusted offline arithmetic oracle. No grammar or external code execution.
const assert=require("node:assert/strict"), fs=require("node:fs"),path=require("node:path");
const origin=require("./origin.json");
const reference=fs.readFileSync(path.join(__dirname,"reference_number.peggy"),"utf8");
assert.equal(require("node:crypto").createHash("sha256").update(reference).digest("hex"),origin.fixtureSha256);
const peggy=require(process.env.PEGGY_MODULE||"peggy");assert.equal(peggy.VERSION,"5.1.1");
const parser=peggy.generate(reference,{allowedStartRules:["number"]});
const raw=["0","-0","00","00001","-0000","0.0","-0.000","1","-1","0.1","0.2","0.3",".5","-.5",".00001","000.01","-000.01","1e0","1e+1","1E-1","001e2","-00e-100000","0e999999","-0e999999","1e999999","-1e999999","1e-999999","-1e-999999","1e309","-1e309","1e308","1.7976931348623157e308","1.7976931348623158e308","1.7976931348623159e308","2.2250738585072014e-308","2.2250738585072011e-308","5e-324","4e-324","2e-324","2.4703282292062327e-324","2.4703282292062328e-324","-2.4703282292062327e-324","9007199254740991","9007199254740992","9007199254740993","9007199254740995","18446744073709551615","1.00000000000000011102230246251565404236316680908203125","1.00000000000000011102230246251565404236316680908203126","1.00000000000000011102230246251565404236316680908203124","-1.00000000000000011102230246251565404236316680908203125"];
for(const e of [-400,-325,-324,-323,-309,-308,-307,-100,-17,-16,-1,0,1,16,17,100,307,308,309,400])for(const m of ["1","-1","9.999999999999999","1.2345678901234567890123456789","000.000001",".000001"])raw.push(m+"e"+e);
for(const n of [16,17,18,50,100,309,400,1000,4096]){
 raw.push("9".repeat(n),"1"+"0".repeat(n)+"e-"+n,"0".repeat(n)+"1","."+"0".repeat(n)+"1","-"+"0".repeat(n),"1e"+"0".repeat(n)+"1","1e-"+"9".repeat(n));
}
let seed=0x6293146c;
function rand(max){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max}
for(let i=0;i<256;i++){
 const count=1+rand(120);let s="";
 for(let j=0;j<count;j++)s+=String(rand(10));
 const dot=rand(count); if(rand(2))s=s.slice(0,dot)+"."+s.slice(dot);
 if(rand(2))s="-"+s;
 if(rand(2))s+="e"+(rand(800)-400);
 raw.push(s)
}
const vals=[...new Set(raw)]; const dv=new DataView(new ArrayBuffer(8));
const cases=vals.map(s=>{assert(/^-?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(s));const number=Number(s);const result=parser.parse(s,{startRule:"number"});assert.deepEqual(Object.keys(result).sort(),["type","value"]);assert.equal(result.type,"literal");if(Number.isFinite(number)){assert(Object.is(result.value,number))}else{assert.equal(result.value,s)};dv.setFloat64(0,number,false);return {raw:s,bits:dv.getBigUint64(0,false).toString(),finite:Number.isFinite(number)}});
const groups=[];for(let i=0;i<cases.length;i+=16)groups.push(cases.slice(i,i+16));
const result="// ECMAScript Number bits for actual Wode number grammar's lexical domain.\nnamespace wood.examples.peg_wode_number_probe\n"+groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.map(c=>"    Expected{raw:"+JSON.stringify(c.raw)+",bits:"+c.bits+"u64,finite:"+c.finite+"},").join("\n")+"\n]}").join("\n")+"\npriv fn expected_groups()->u64{"+groups.length+"u64}\npriv fn expected_cases(i:u64)->Vec<Expected>{match i{\n"+groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),").join("\n")+"\n    _=>[],\n}}\n";
const dir=path.resolve(__dirname,"../../examples/peg-wode-number-probe");
const target=path.join(dir,"expected.blood");
const json=JSON.stringify(cases,null,2)+"\n";
if(process.argv.includes("--write")){fs.writeFileSync(target,result);fs.writeFileSync(path.join(__dirname,"cases.json"),json)}
else{assert.equal(fs.readFileSync(target,"utf8"),result);assert.equal(fs.readFileSync(path.join(__dirname,"cases.json"),"utf8"),json)}
console.log(JSON.stringify({node:process.version,cases:cases.length,finite:cases.filter(c=>c.finite).length,nonfinite:cases.filter(c=>!c.finite).length}));
