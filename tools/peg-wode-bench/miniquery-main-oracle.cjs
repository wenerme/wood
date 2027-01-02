'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {normalize,project,units}=require('./miniquery-main-normalize.cjs');
const [wode,peggyPath,mode='--corpus']=process.argv.slice(2);
assert(wode&&peggyPath&&['--corpus','--write','--check'].includes(mode));
const peggy=require(path.resolve(peggyPath));assert.equal(peggy.VERSION,'5.1.1');
const root=path.resolve(__dirname,'../..');
const dir=path.join(root,'tools/peg-wode-miniquery-main');
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const fixture=fs.readFileSync(path.join(dir,'capture.peggy'),'utf8');
const init=fs.readFileSync(path.join(dir,'reference_init.peggy'),'utf8');
const priorFile=path.join(dir,'corpus.json');
const priorRaw=fs.readFileSync(priorFile);
assert.equal(hash(priorRaw),'13b5f034ca0fedbff644a89d28427c4d6fb4d7d9cc44d52f1a70362999667c8f');
assert.equal(hash(fixture),'278babe271262218ab43b8af98f89db77285fe09179163b75de6e6774e4e37ff');
assert.equal(hash(init),'4d5aa863c6f5251d9b1b9ab14fb2867b665efe8169083ce8dc286b1b609c822d');
const origin=JSON.parse(fs.readFileSync(path.join(dir,'origin.json')));
assert.equal(origin.commit,'52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d');
const source=execFileSync('git',['-C',wode,'show',origin.commit+':'+origin.path],{encoding:'utf8'});
assert.equal(execFileSync('git',['-C',wode,'rev-parse',origin.commit+':'+origin.path],{encoding:'utf8'}).trim(),origin.blob);
let cursor=0;
for(const s of origin.slices){
  assert.equal(s.fixtureStart,cursor);
  const part=source.slice(s.start,s.end);assert.equal(hash(part),s.sha256);
  assert.equal(part,fixture.slice(s.fixtureStart,s.fixtureEnd));cursor=s.fixtureEnd;
}
assert.equal(cursor,fixture.length);
assert.equal(origin.slices.length,45);
assert.equal(origin.initializers.map(i=>{const part=source.slice(i.start,i.end);assert.equal(hash(part),i.sha256);return part;}).join(''),init);
const prior=JSON.parse(priorRaw);
assert.deepEqual(prior.allowedStarts,['Main','QueryExpr']);
const original=peggy.generate(source,{allowedStartRules:['Main']});
const closure=peggy.generate(init+'\n'+fixture,{allowedStartRules:['Main']});
// The input base is exactly the previously admitted Main wrapper oracle,
// not a newly generated sample or a manually transcribed AST.
function oldProject(v){
  switch(v.t){
    case 'text':return {kind:'text',units:v.v};
    case 'list':return {kind:'list',items:v.v.map(oldProject)};
    case 'int':return {kind:'integer',value:v.v};
    case 'null':return {kind:'null'};
    case 'undefined':return {kind:'undefined'};
    default:throw Error('Unexpected pinned fixture capture');
  }
}
function raw(parser,input){
  try{return {accepted:true,ast:parser.parse(input)};}
  catch(e){if(e instanceof parser.SyntaxError)return {accepted:false};throw e;}
}
function checked(input){
  const upstream=raw(original,input);
  // Compare actual raw objects independently, including undefined and
  // signed zero, before projecting the benchmark representation.
  assert.deepEqual(raw(closure,input),upstream,{input});
  return {start:0,units:units(input),accepted:upstream.accepted,
    ...(upstream.accepted?{value:project(normalize(upstream.ast))}:{})};
}
const base=prior.cases.filter(c=>c.start===0).map(c=>{
  const input=String.fromCharCode(...c.units),out=checked(input);
  assert.deepEqual(out,{start:0,units:c.units,accepted:c.expected.ok,
    ...(c.expected.ok?{value:oldProject(c.expected.v)}:{})});
  return out;
});
assert.equal(base.length,283);assert.equal(base.filter(c=>c.accepted).length,242);
const query=prior.cases.filter(c=>c.start===1);
assert.deepEqual(query.map(c=>({...c,start:0})),prior.cases.filter(c=>c.start===0));
const seen=new Set(base.map(c=>String.fromCharCode(...c.units)));
const goldens=prior.goldens.map(g=>base.findIndex(c=>String.fromCharCode(...c.units)===g.input));
assert.equal(goldens.length,48);assert.equal(new Set(goldens).size,48);
assert(goldens.every(i=>i>=0&&base[i].accepted));
const realistic=[
 "profile.age between 18 and 28 AND (attrs.vendor.code = 'wener' OR attrs.test = true)",
 "status in ['ready','pending',] AND NOT archived IS TRUE AND owner.id <> 0",
 "length(name) >= 3 AND name LIKE '%demo%' OR priority BETWEEN 1 AND 5",
 "case when score >= 90 then 'A' when score >= 60 then 'B' else 'C' end = 'A' AND active = true",
 "(price * quantity + tax) > 100 AND (region IN ['sh','hk'] OR region IS NULL)",
 "a/*filter*/.b >= 1 AND -- comment\n (c NOT IN [1,2,3] OR date(created_at) = '2023-02-01')",
];
const long=[
 Array.from({length:18},(_,i)=>"attrs.field"+i+" = "+i).join(" AND "),
 Array.from({length:16},(_,i)=>"(a"+i+" >= "+i+" OR b"+i+" IS NULL)").join(" AND "),
 "id IN ["+Array.from({length:80},(_,i)=>i).join(",")+"]",
 "case "+Array.from({length:12},(_,i)=>"when grade = "+i+" then 'level"+i+"'").join(" ")+" else 'other' end = 'level7'",
 "sum("+Array.from({length:48},(_,i)=>"v"+i).join(",")+") >= 12 AND enabled = true",
 Array.from({length:18},(_,i)=>"p"+i+" + q"+i+" * 2 > 0").join(" OR "),
];
const extension=[];
for(const [category,inputs,expected] of [
 ['realistic_main',realistic,true],['long_accepted',long,true],
 ['late_rejected',long.map(x=>x+' AND ('),false],
]){
  for(const input of inputs){
    assert(!seen.has(input));seen.add(input);
    const row=checked(input);assert.equal(row.accepted,expected,{input,category});
    extension.push({...row,benchmarkGroup:category});
  }
}
const result={peggy:peggy.VERSION,allowedStarts:['Main'],baseCount:base.length,
  upstreamGoldens:{count:goldens.length,indices:goldens,sourceCommit:origin.commit,
    sourceBlob:origin.upstreamTests.blob,sourcePath:origin.upstreamTests.path},
  admittedCorpusSha256:hash(priorRaw),cases:[...base,...extension]};
const out=JSON.stringify(result)+'\n';
const target=path.join(__dirname,'miniquery-main-corpus.json');
if(mode==='--write')fs.writeFileSync(target,out);
else if(mode==='--check')assert.equal(fs.readFileSync(target,'utf8'),out);
else process.stdout.write(out);
