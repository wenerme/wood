const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const dir=__dirname;
const root=path.resolve(dir,'../..');
const [wode,peggyPath,mode]=process.argv.slice(2);
const peggy=require(path.resolve(peggyPath));
assert.equal(peggy.VERSION,'5.1.1');
const origin=JSON.parse(fs.readFileSync(path.join(dir,'origin.json'),'utf8'));
const source=execFileSync('git',['-C',wode,'show',origin.commit+':'+origin.path],{encoding:'utf8'});
assert.equal(execFileSync('git',['-C',wode,'rev-parse',origin.commit+':'+origin.path],{encoding:'utf8'}).trim(),origin.blob);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const fixture=fs.readFileSync(path.join(dir,'capture.peggy'),'utf8');
assert.equal(sha(fixture),origin.fixtureSha256);
let cursor=0;
for(const slice of origin.slices){assert.equal(slice.fixtureStart,cursor);const text=source.slice(slice.start,slice.end);assert.equal(sha(text),slice.sha256);assert.equal(text,fixture.slice(slice.fixtureStart,slice.fixtureEnd));cursor=slice.fixtureEnd;}
assert.equal(cursor,fixture.length);
const init=fs.readFileSync(path.join(dir,'reference_init.peggy'),'utf8');
assert.equal(source.slice(origin.referenceInitializer.start,origin.referenceInitializer.end),init);assert.equal(sha(init),origin.referenceInitSha256);
const startRules=['Value','ref','name'];
const original=peggy.generate(source,{allowedStartRules:startRules});
const reduced=peggy.generate(init+'\n'+fixture,{allowedStartRules:startRules});
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const text=s=>({t:'text',v:units(s)}),list=v=>({t:'list',v}),integer=v=>({t:'int',v});
const bitTag=n=>{const a=new DataView(new ArrayBuffer(8));a.setFloat64(0,n,false);return list([text('f64'),...Array.from({length:4},(_,i)=>integer(a.getUint16(i*2,false)))]);};
function normalize(v){if(v&&v.type==='ref')return list([text('ref'),list(v.value.map(text))]);if(v&&v.type==='literal'){const r=v.value;return list([text('literal'),typeof r==='number'?bitTag(r):typeof r==='boolean'?list([text('bool'),integer(+r)]):r===null?{t:'null'}:text(r)]);}if(typeof v==='string')return text(v);throw Error('Unexpected original AST');}
const run=(parser,s,startRule)=>{try{return {ok:true,v:normalize(parser.parse(s,{startRule}))};}catch(e){if(e instanceof parser.SyntaxError)return {ok:false};throw e;}};
const words=['FALSE','NULL','TRUE','AND','AS','BETWEEN','CASE','ELSE','END','ILIKE','IN','IS','LIKE','NOT','OR','RLIKE','THEN','WHEN'];
const names=['a','b2','A_9','x.y','a . b','a/*x*/.b','a--x\n.b','a--x.b','x.','a..b','a. b . c','_a','9x','é','K','ſ','İ','😀','','nullValue','trueValue','falsex','AS_','IN9'];
for(const k of words)names.push(k,k.toLowerCase(),k[0]+k.slice(1).toLowerCase(),k+'x','a.'+k);
const literals=['0','-0','+0','00','0001','1','-1','+.1','-.1','.1','1.','1e2','1.0','-0.0','+0.0','9007199254740991','9007199254740992','9007199254740993','9007199254740995','100000000000000000001','999999999999999999999','123456789012345678901234567890','0.'+'0'.repeat(323)+'5','-0.'+'0'.repeat(325)+'1','9'.repeat(309),'-'+'9'.repeat(309),'9'.repeat(30)+'.5','true','false','TRUE','FALSE','True','False','null','NULL','Null',"'a'","''",'"a"', '""',"'a😀b'","'\ud800'","'\udc00'","'\n'","'a\\b'","'a\"b'",'"a\'b"',"'a''b'","'unfinished",' 1','1 ','trueValue','TrueValue'];
// Exactly one finite decimal-digit parser reference; long integer cases retain V8 parseInt results independently.
let seed=0x91d3ab45;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;}
for(let i=0;i<96;i++){const len=1+rand()%32;let digits='';for(let j=0;j<len;j++)digits+=String(rand()%10);if(i%3===0)digits='-'+digits;if(i%3===1)digits+='.'+String(rand()%100000);literals.push(digits);}
const cases=[];for(const startRule of startRules){for(const input of new Set(startRule==='Value'?[...names,...literals]:names)){const expected=run(original,input,startRule);assert.deepEqual(run(reduced,input,startRule),expected,{input,startRule});cases.push({start:startRules.indexOf(startRule),units:units(input),expected});}}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
function capture(v){switch(v.t){case'text':return '.Text{units:'+arr(v.v)+'}';case'list':return '.List{items:['+v.v.map(capture).join(',')+']}';case'int':return '.Integer{value:'+v.v+'i64}';case'null':return '.Null';default:throw Error(v.t);}}
let blood='namespace wood.examples.peg_wode_miniquery_value_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
blood+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{\n    match group{\n';
groups.forEach((g,i)=>blood+='        '+i+'u64=>expected_group_'+i+'(),\n');blood+='        _=>[],\n    }\n}\n';
groups.forEach((g,i)=>{blood+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n';for(const c of g)blood+='    ExpectedCase{start:'+c.start+'u8,input:'+arr(c.units)+',value:'+(c.expected.ok?'.Some('+capture(c.expected.v)+')':'.None')+'},\n';blood+=']}\n';});
const target=path.join(root,'examples/peg-wode-miniquery-value-generated/expected.blood');if(mode==='--check'||mode==='--corpus')assert.equal(fs.readFileSync(target,'utf8'),blood);else fs.writeFileSync(target,blood);
if(mode==='--corpus'){
  // Reuse the exact 481 upstream-vs-closure cases above; no new generated
  // inputs, no rewrite of expected.blood. Convert fixture-only t/v tags to
  // the established cross-suite benchmark capture representation.
  function project(v){switch(v.t){
    case 'text':return {kind:'text',units:v.v};
    case 'list':return {kind:'list',items:v.v.map(project)};
    case 'int':return {kind:'integer',value:v.v};
    case 'null':return {kind:'null'};
    default:throw Error('Unexpected capture tag '+v.t);
  }}
  console.log(JSON.stringify({peggy:peggy.VERSION,allowedStarts:startRules,baseCount:cases.length,
    cases:cases.map(c=>({start:c.start,units:c.units,accepted:c.expected.ok,...(c.expected.ok?{value:project(c.expected.v)}:{})}))}));
}else console.log(JSON.stringify({cases:cases.length,accepted:cases.filter(c=>c.expected.ok).length,rejected:cases.filter(c=>!c.expected.ok).length,groups:groups.length,sha256:sha(blood)}));
