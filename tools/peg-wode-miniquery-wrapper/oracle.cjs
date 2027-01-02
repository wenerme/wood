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
// Verify exact Git blob bytes in either input mode before compiling trusted code.
assert.equal(crypto.createHash('sha1').update('blob '+Buffer.byteLength(source)+'\0').update(source).digest('hex'),origin.blob);
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const fixture=fs.readFileSync(path.join(dir,'capture.peggy'),'utf8');
assert.equal(sha(fixture),origin.fixtureSha256);
let cursor=0;
for(const slice of origin.slices){if(cursor===origin.reduction.fixtureStart){assert.equal(fixture.slice(cursor,origin.reduction.fixtureEnd),origin.reduction.text);assert.equal(sha(origin.reduction.text),origin.reduction.sha256);cursor=origin.reduction.fixtureEnd;}assert.equal(slice.fixtureStart,cursor);const text=source.slice(slice.start,slice.end);assert.equal(sha(text),slice.sha256);assert.equal(text,fixture.slice(slice.fixtureStart,slice.fixtureEnd));cursor=slice.fixtureEnd;}
assert.equal(cursor,fixture.length);
const init=fs.readFileSync(path.join(dir,'reference_init.peggy'),'utf8');
assert.equal(source.slice(origin.referenceInitializer.start,origin.referenceInitializer.end),init);assert.equal(sha(init),origin.referenceInitSha256);
const startRules=['QueryExpr','Expr'];
const original=peggy.generate(source,{allowedStartRules:startRules});
const reduced=peggy.generate(init+'\n'+fixture,{allowedStartRules:startRules});
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const text=s=>({t:'text',v:units(s)}),list=v=>({t:'list',v}),integer=v=>({t:'int',v});
const bitTag=n=>{const a=new DataView(new ArrayBuffer(8));a.setFloat64(0,n,false);return list([text('f64'),...Array.from({length:4},(_,i)=>integer(a.getUint16(i*2,false)))]);};
function normalize(v){if(v&&v.type==='ref')return list([text('ref'),list(v.value.map(text))]);if(v&&v.type==='literal'){const r=v.value;return list([text('literal'),typeof r==='number'?bitTag(r):typeof r==='boolean'?list([text('bool'),integer(+r)]):r===null?{t:'null'}:text(r)]);}if(typeof v==='string')return text(v);throw Error('Unexpected original AST');}
const run=(parser,s,startRule)=>{try{return {ok:true,v:normalize(parser.parse(s,{startRule}))};}catch(e){if(e instanceof parser.SyntaxError)return {ok:false};throw e;}};
// Reduced OrExpr=Value: constrain comparison to literal/ref expressions plus
// surrounding comments and whitespace, not general compound expressions.
const accepted=['a','a.b','1','-0','true','null','1.25',"'text'",'"x"',"''","'😀'"];
const wrappers=['',' ','\t','\n','/*x*/','--x\n'];
// Exclude lexical strings which the full grammar legitimately treats as
// a different expression (e.g. a--x.b is comment after ref, still tested
// independently by wrapper whitespace around simple values).
const simpleRejected=['',' ','AND','OR','a.','a..b','1.','(',')',"'unterminated",'9x','😀'];
const cases=[];for(const startRule of startRules){
  const inputs=new Set(simpleRejected);
  for(const v of accepted){for(const w of wrappers){inputs.add(w+v);inputs.add(v+w);inputs.add(w+v+w);}}
  for(const input of inputs){const expected=run(original,input,startRule);assert.deepEqual(run(reduced,input,startRule),expected,{input,startRule});cases.push({start:startRules.indexOf(startRule),units:units(input),expected});}
}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
function capture(v){switch(v.t){case'text':return '.Text{units:'+arr(v.v)+'}';case'list':return '.List{items:['+v.v.map(capture).join(',')+']}';case'int':return '.Integer{value:'+v.v+'i64}';case'null':return '.Null';default:throw Error(v.t);}}
let blood='namespace wood.examples.peg_wode_miniquery_wrapper_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
blood+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{\n    match group{\n';
groups.forEach((g,i)=>blood+='        '+i+'u64=>expected_group_'+i+'(),\n');blood+='        _=>[],\n    }\n}\n';
groups.forEach((g,i)=>{blood+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n';for(const c of g)blood+='    ExpectedCase{start:'+c.start+'u8,input:'+arr(c.units)+',value:'+(c.expected.ok?'.Some('+capture(c.expected.v)+')':'.None')+'},\n';blood+=']}\n';});
const target=path.join(root,'examples/peg-wode-miniquery-wrapper-generated/expected.blood');if(mode==='--check')assert.equal(fs.readFileSync(target,'utf8'),blood);else fs.writeFileSync(target,blood);
console.log(JSON.stringify({cases:cases.length,accepted:cases.filter(c=>c.expected.ok).length,rejected:cases.filter(c=>!c.expected.ok).length,groups:groups.length,sha256:sha(blood)}));
