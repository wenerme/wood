// Trusted, reviewed fixture only. Never execute arbitrary submitted grammar code.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [modulePath,mode]=process.argv.slice(2);
const peggy=require(path.resolve(modulePath));
assert.equal(peggy.VERSION,'5.1.1');
const source=fs.readFileSync(path.join(__dirname,'capture.peggy'),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
assert.equal(sha(source),'cef6d5115be496f93e4a9de6feda48a8b82398992e56e34eb3e4b6bcb5de7fe1');
const startRules=['start','single','multiple','repeated','choice'];
const parser=peggy.generate(source,{allowedStartRules:startRules});
const inputs=['','a','b','(a)','(b)','(x)','[a,x,b]','[b,x,a]','[a,x,a]','[b,x,b]','[x,x,a]','[a,y,b]','{}','{a;}','{b;}','{a;b;}','{a;a;}','{b;a;}','{b;b;}','{a;b;a;}','{a;b}','{a;z;}','{;}', '<ax>','<ay>','<bx>','<by>','<az>','<cx>','<ayx>','<a>','😀'];
for(const input of [...inputs])if(input){inputs.push(input+'!');inputs.push(input.slice(0,-1));}
const units=s=>'['+Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',')+']';
function capture(v){
  if(typeof v==='string')return '.Text{units:'+units(v)+'}';
  if(Array.isArray(v))return '.List{items:['+v.map(capture).join(',')+']}';
  if(v===null)return '.Null';
  if(v===undefined)return '.Undefined';
  throw Error('Unknown capture type');
}
const cases=[];
let accepted=0,rejected=0;
for(const startRule of startRules)for(const input of new Set(inputs)){
  let value;
  try {value='.Some('+capture(parser.parse(input,{startRule}))+')';accepted++;}
  catch(e){if(!(e instanceof parser.SyntaxError))throw e;value='.None';rejected++;}
  cases.push('    ExpectedCase{start:'+startRules.indexOf(startRule)+'u8,input:'+units(input)+',value:'+value+'},');
}
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
let output='namespace wood.examples.peg_named_pluck_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
output+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{match group{\n';
groups.forEach((g,i)=>output+='    '+i+'u64=>expected_group_'+i+'(),\n');
output+='    _=>[],\n}}\n';
groups.forEach((g,i)=>output+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n'+g.join('\n')+'\n]}\n');
const file=path.resolve(__dirname,'../../examples/peg-named-pluck-generated/expected.blood');
if(mode==='--check')assert.equal(fs.readFileSync(file,'utf8'),output);else fs.writeFileSync(file,output);
console.log(JSON.stringify({cases:cases.length,accepted,rejected,groups:groups.length,sha256:sha(output)}));
