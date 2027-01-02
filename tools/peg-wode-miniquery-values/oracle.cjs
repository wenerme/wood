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
const source=fs.statSync(wode).isFile()?fs.readFileSync(wode,'utf8'):execFileSync('git',['-C',wode,'show',origin.commit+':'+origin.path],{encoding:'utf8'});
assert.equal(crypto.createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex'),origin.blob);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const fixture=fs.readFileSync(path.join(dir,'capture.peggy'),'utf8');
assert.equal(sha(fixture),origin.fixtureSha256);
let cursor=0;
for(const slice of origin.slices){assert.equal(slice.fixtureStart,cursor);const text=source.slice(slice.start,slice.end);assert.equal(sha(text),slice.sha256);assert.equal(text,fixture.slice(slice.fixtureStart,slice.fixtureEnd));cursor=slice.fixtureEnd;}
assert.equal(cursor,fixture.length);
const init=fs.readFileSync(path.join(dir,'reference_init.peggy'),'utf8');
assert.equal(source.slice(origin.referenceInitializer.start,origin.referenceInitializer.end),init);assert.equal(sha(init),origin.referenceInitSha256);
const startRules=['Values','List','AnyValue','FunctionCall'];
const original=peggy.generate(source,{allowedStartRules:startRules});
const reduced=peggy.generate(init+'\n'+fixture,{allowedStartRules:startRules});
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const text=s=>({t:'text',v:units(s)}),list=v=>({t:'list',v}),integer=v=>({t:'int',v});
const bitTag=n=>{const a=new DataView(new ArrayBuffer(8));a.setFloat64(0,n,false);return list([text('f64'),...Array.from({length:4},(_,i)=>integer(a.getUint16(i*2,false)))]);};
function normalize(v){if(Array.isArray(v))return list(v.map(normalize));if(v&&v.type==='list')return list([text('list'),normalize(v.items)]);if(v&&v.type==='func')return list([text('func'),text(v.name),normalize(v.args)]);if(v&&v.type==='ref')return list([text('ref'),list(v.value.map(text))]);if(v&&v.type==='literal'){const r=v.value;return list([text('literal'),typeof r==='number'?bitTag(r):typeof r==='boolean'?list([text('bool'),integer(+r)]):r===null?{t:'null'}:text(r)]);}if(typeof v==='string')return text(v);throw Error('Unexpected original AST');}
const run=(parser,s,startRule)=>{try{return {ok:true,v:normalize(parser.parse(s,{startRule}))};}catch(e){if(e instanceof parser.SyntaxError)return {ok:false};throw e;}};
// Explicit edge cases exercise empty optional, trailing delimiter rollback,
// multiple iterations and each wrapper's own whitespace boundaries.
const base=['',' ','\t','\n','/*x*/','1','1,','1 ','1, ','1,2 ','1,2','1,2,','1,,2',',','1,,','1 /*x*/, 2','1,/*x*/2','1,--x\n2','1,/*open','a.b,c.d','a.','1, true, null','-0,+0,.1','9007199254740993','1e3','TRUE,false,Null','a,AND','a,orxx','a,é',"'😀','x'","'\ud800'","'a,b',1",'"x,y",a','"unterminated','(1)','[1,2]','1,(2)','true,x.y', 'a/*x*/.b,2'];
const tail=['1','-0','false','null','a.b',"'x,y'","'😀'"];
const sep=[',',', ', ' , ', '/*x*/,', ',--c\n', ',,'];
const values=new Set(base);
for(let i=0;i<tail.length;i++)for(let j=0;j<sep.length;j++){
  const pair=tail[i]+sep[j]+tail[(i+j+1)%tail.length];
  values.add(pair);values.add(pair+',');values.add(pair+', '+tail[(i+j+2)%tail.length]);
}
const perRule={Values:values,List:new Set(['','[','(',']',')','[1)','(1]','[[1]]','[1, (2)]']),AnyValue:new Set(['',' ','a','a.b','1','true','null','a,1','[x]','(x)','foo()']),FunctionCall:new Set(['','a','f(','f)','f(1))','and()','false()','foo.bar(1)','f (1,)','f( )','f((1))','f([1])'])};
for(const [i,v] of [...values].entries()){
  perRule.List.add('['+v+']');perRule.List.add('('+v+')');
  perRule.AnyValue.add(i%2===0?'['+v+']':v);
  perRule.FunctionCall.add('f('+v+')');perRule.FunctionCall.add('f ('+v+' )');
}
const cases=[];for(const startRule of startRules){for(const input of perRule[startRule]){
  const expected=run(original,input,startRule);assert.deepEqual(run(reduced,input,startRule),expected,{input,startRule});
  cases.push({start:startRules.indexOf(startRule),units:units(input),expected});
}}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
function capture(v){switch(v.t){case'text':return '.Text{units:'+arr(v.v)+'}';case'list':return '.List{items:['+v.v.map(capture).join(',')+']}';case'int':return '.Integer{value:'+v.v+'i64}';case'null':return '.Null';default:throw Error(v.t);}}
let blood='namespace wood.examples.peg_wode_miniquery_values_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
blood+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{\n    match group{\n';
groups.forEach((g,i)=>blood+='        '+i+'u64=>expected_group_'+i+'(),\n');blood+='        _=>[],\n    }\n}\n';
groups.forEach((g,i)=>{blood+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n';for(const c of g)blood+='    ExpectedCase{start:'+c.start+'u8,input:'+arr(c.units)+',value:'+(c.expected.ok?'.Some('+capture(c.expected.v)+')':'.None')+'},\n';blood+=']}\n';});
const target=path.join(root,'examples/peg-wode-miniquery-values-generated/expected.blood');if(mode==='--check'||mode==='--corpus')assert.equal(fs.readFileSync(target,'utf8'),blood);else fs.writeFileSync(target,blood);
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
