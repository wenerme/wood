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
const startRules=['AliasExpr','Exprs'];
const original=peggy.generate(source,{allowedStartRules:startRules});
const reduced=peggy.generate(init+'\n'+fixture,{allowedStartRules:startRules});
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const text=s=>({t:'text',v:units(s)}),list=v=>({t:'list',v}),integer=v=>({t:'int',v});
const bitTag=n=>{const a=new DataView(new ArrayBuffer(8));a.setFloat64(0,n,false);return list([text('f64'),...Array.from({length:4},(_,i)=>integer(a.getUint16(i*2,false)))]);};
function normalize(v){if(Array.isArray(v))return list(v.map(normalize));if(v===null)return {t:'null'};if(v===undefined)return {t:'undefined'};if(v&&v.type==='alias')return list([text('alias'),normalize(v.expr),text(v.alias)]);if(v&&v.type==='ref')return list([text('ref'),list(v.value.map(text))]);if(v&&v.type==='literal'){const r=v.value;return list([text('literal'),typeof r==='number'?bitTag(r):typeof r==='boolean'?list([text('bool'),integer(+r)]):r===null?{t:'null'}:text(r)]);}if(typeof v==='string')return text(v);throw Error('Unexpected original AST');}
const run=(parser,s,startRule)=>{try{return {ok:true,v:normalize(parser.parse(s,{startRule}))};}catch(e){if(e instanceof parser.SyntaxError)return {ok:false};throw e;}};
// Reduced OrExpr=Value is the sole explicitly declared dependency
// reduction. Compare only simple values and the alias/list syntax so
// the original full expression grammar is also an independent oracle.
const simple=['a','a.b','1','-0','true','null','1.25',"'text'",'"x"',"''","'😀'"];
const alias=new Set(['',' ','a as','a as and','a as b.c','a as b,','a as b c','a as _bad','a as 9','a ASb','a AS b','a as B','a as b--x','a as b /*x*/','a as b\n','a/*x*/AS/*x*/b']);
const exprs=new Set(['',' ','a,','a, ','a,,','a, ,b',',a','a b','a,,,b',"'x,y'",'1,2,3,','1,2,','1,--x\n2','1,/*x*/2','a,AND','a , b']);
for(const v of simple){
  alias.add(v); alias.add(' '+v+' ');
  for(const keyword of ['as','AS','As','aS','ASx','a'])for(const name of ['x','AND','x_y'])alias.add(v+' '+keyword+' '+name);
  for(const sep of [',',', ',' /*x*/, ',',--x\n',',,'])for(const tail of ['b','-0','null',"'y'"]){
    exprs.add(v+sep+tail);exprs.add(v+sep+tail+',');
  }
}
const cases=[];for(const startRule of startRules){
  for(const input of startRule==='AliasExpr'?alias:exprs){
    const expected=run(original,input,startRule);assert.deepEqual(run(reduced,input,startRule),expected,{input,startRule});
    cases.push({start:startRules.indexOf(startRule),units:units(input),expected});
  }
}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
function capture(v){switch(v.t){case'text':return '.Text{units:'+arr(v.v)+'}';case'list':return '.List{items:['+v.v.map(capture).join(',')+']}';case'int':return '.Integer{value:'+v.v+'i64}';case'null':return '.Null';case'undefined':return '.Undefined';default:throw Error(v.t);}}
let blood='namespace wood.examples.peg_wode_miniquery_alias_exprs_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
blood+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{\n    match group{\n';
groups.forEach((g,i)=>blood+='        '+i+'u64=>expected_group_'+i+'(),\n');blood+='        _=>[],\n    }\n}\n';
groups.forEach((g,i)=>{blood+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n';for(const c of g)blood+='    ExpectedCase{start:'+c.start+'u8,input:'+arr(c.units)+',value:'+(c.expected.ok?'.Some('+capture(c.expected.v)+')':'.None')+'},\n';blood+=']}\n';});
const target=path.join(root,'examples/peg-wode-miniquery-alias-exprs-generated/expected.blood');if(mode==='--check')assert.equal(fs.readFileSync(target,'utf8'),blood);else fs.writeFileSync(target,blood);
console.log(JSON.stringify({cases:cases.length,accepted:cases.filter(c=>c.expected.ok).length,rejected:cases.filter(c=>!c.expected.ok).length,groups:groups.length,sha256:sha(blood)}));
