const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const d=new DataView(new ArrayBuffer(8));
function bits(x){d.setFloat64(0,x,false);return d.getBigUint64(0,false)}
function number(b){d.setBigUint64(0,b,false);return d.getFloat64(0,false)}
const mask=(1n<<64n)-1n;
const cases=new Map();
function add(b){if(b<0n||b>mask)return;const x=number(b);if(!Number.isFinite(x))return;cases.set(b,{bits:b.toString(),spelling:Object.is(x,-0)?"-0":String(x)})}
function neighbors(x){const b=bits(x);for(let i=-2n;i<=2n;i++)add(b+i)}
for(const x of [0,-0,1,-1,0.1,-0.1,0.000001,0.0000001,1e20,1e21,1e22,1e16,1e15,9007199254740991,9007199254740992,Number.MIN_VALUE,Number.MAX_VALUE,2.2250738585072014e-308,2.225073858507201e-308,1.0000000000000002,0.9999999999999999]){neighbors(x);neighbors(-x)}
for(let e=-1074;e<=1023;e+=17){neighbors(2**e);neighbors(-(2**e))}
for(let e=-323;e<=308;e+=7){neighbors(10**e);neighbors(-(10**e))}
let s=0x9e3779b97f4a7c15n;
for(let i=0;i<2048;i++){s^=s<<13n;s&=mask;s^=s>>7n;s^=s<<17n;s&=mask;add(s)}
const prior=path.resolve(__dirname,"../peg-wode-number/cases.json");
{
 const raw=fs.readFileSync(prior);
 assert.equal(crypto.createHash("sha256").update(raw).digest("hex"),"dd09f6bbd83d69ae5ac007db2ed4f8f226287bfd0e2f0c45d60e98453ea2e613");
 for(const c of JSON.parse(raw))add(BigInt(c.bits));
}
const values=[...cases.values()],groups=[];
for(let i=0;i<values.length;i+=32)groups.push(values.slice(i,i+32));
const code="// Independent ECMAScript shortest Number spelling (Wode preserves -0).\nnamespace wood.examples.peg_wode_number_format\n"+
groups.map((g,i)=>"priv fn expected_group_"+i+"()->Vec<Expected>{[\n"+g.map(c=>"    Expected{bits:"+c.bits+"u64,spelling:"+JSON.stringify(c.spelling)+"},").join("\n")+"\n]}").join("\n")+
"\npriv fn expected_groups()->u64{"+groups.length+"u64}\npriv fn expected_cases(i:u64)->Vec<Expected>{match i{\n"+
groups.map((g,i)=>"    "+i+"u64=>expected_group_"+i+"(),").join("\n")+"\n    _=>[],\n}}\n";
const target=path.resolve(__dirname,"../../examples/peg-wode-number-format/expected.blood");
if(process.argv[2]==="--write"){fs.writeFileSync(target,code);fs.writeFileSync(path.join(__dirname,"cases.json"),JSON.stringify(values,null,2)+"\n")}
else {assert.equal(fs.readFileSync(target,"utf8"),code);assert.equal(fs.readFileSync(path.join(__dirname,"cases.json"),"utf8"),JSON.stringify(values,null,2)+"\n")}
console.log(JSON.stringify({cases:values.length,sha256:crypto.createHash("sha256").update(code).digest("hex")}));
