// Actual Wode SQL source extraction and action-free SQLite token oracle.
// Parse upstream grammar descriptions only; never execute their initializers,
// semantic predicates or actions. Generate only the exact audited closure.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check']=process.argv.slice(2);
assert(checkout&&peggyRoot&&['--check','--write'].includes(mode));
const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));
assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const blob=bytes=>crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),revision);
const prefixes='packages/wener-miniquery/src/';
const sources={sqlite:['sqlite/grammar/tokens.peggy','6bc3ed3290bbe45a143b567d7ec05102627aa5e1'],postgres:['postgres/grammar/tokens.peggy','cb292113a3fb94991001fd63cabdfeae28ee1fcb']};
const allowed=new Set(['choice','sequence','text','group','class','literal','one_or_more','zero_or_more','optional','rule_ref','labeled','simple_not']);
function describe(dialect,starts){
 const [file,expected]=sources[dialect],path=prefixes+file;
 assert.equal(git('rev-parse',revision+':'+path),expected);
 const bytes=readFileSync(resolve(checkout,path));assert.equal(blob(bytes),expected);
 const text=bytes.toString('utf8'),ast=peggy.parser.parse(text,{grammarSource:path,reservedWords:peggy.RESERVED_WORDS});
 const map=new Map(ast.rules.map(rule=>[rule.name,rule]));
 const names=new Set(),types={};
 function visit(node){
  assert(allowed.has(node.type),`closure has executable or unadmitted node: ${node.type}`);
  types[node.type]=(types[node.type]??0)+1;
  if(node.type==='rule_ref')walk(node.name);
  if(node.expression)visit(node.expression);
  if(node.delimiter)visit(node.delimiter);
  for(const child of node.elements??[])visit(child);
  for(const child of node.alternatives??[])visit(child);
 }
 function walk(name){if(names.has(name))return;names.add(name);assert(map.has(name),name);visit(map.get(name).expression)}
 for(const start of starts)walk(start);
 const rules=ast.rules.filter(r=>names.has(r.name));
 const spans=rules.map(r=>{
  const start=r.location.start.offset,end=r.location.end.offset,source=text.slice(start,end);
  return {name:r.name,start,end,unit:'utf16',sha256:sha(source),source};
 });
 return {path,blob:expected,starts,rules:spans,nodeTypes:types,closure:spans.map(s=>s.source).join('')};
}
const sqlite=describe('sqlite',['parameter_token']);
assert.deepEqual(sqlite.rules.map(r=>r.name),['ident_part','parameter_token']);
const postgres=describe('postgres',['numeric_token','integer_token','dollar_tag']);
assert.deepEqual(postgres.rules.map(r=>r.name),['ident_start','ident_tag_part','ident_part','digits','integer_token','numeric_token','dollar_tag']);
const pgAst=peggy.parser.parse(postgres.closure,{reservedWords:peggy.RESERVED_WORDS});
const pgChoice=pgAst.rules.find(r=>r.name==='ident_tag_part').expression;
assert.deepEqual(pgChoice.alternatives.map(x=>x.type),['rule_ref','class']);
assert.equal(pgChoice.alternatives[1].unicode,false);
// This is a source audit prediction, not an actual Wood generation verdict.
const origin={revision,peggyVersion:peggy.VERSION,sqlite:{...sqlite,closureSha256:sha(sqlite.closure)},postgresAnalysis:{...postgres,closureSha256:sha(postgres.closure),predictedGuard:'generator_class_choice conservatively treats rule_ref plus non-u class as possible Unicode optimizer interaction; not compiled or admitted'}};
const parser=peggy.generate(sqlite.closure,{allowedStartRules:sqlite.starts});
const inputs=new Set(['','?','?0','?01','?123','?99999999999999999999999999999999','?x','?+1','?-1','?1.0','?1e2','?1 ',' ?1','?1\0','??',':','@','$',':0',':$','::a',':a:b',':a::',':a:::b',':a::::b',':a::b',':::',':a(',':a)','@a?','$a::b(c)','$a::b(c)d','foo',"'$a'",'@x\n']);
const names=['a','_','0','foo123','$','é','中','😀','\ud800','\udc00','a\ud800','a::b','::a','::::a','a::','a$1','a:b','a::::b'];
const suffixes=['','()','(x)','(a::b)','(😀)','(a b)','(a\t)','(a\n)','(a\v)','(a\f)','(a\r)','(a\0)','(a(b)','(unterminated',')','()x'];
for(const marker of [':','@','$']){
 for(const name of names){inputs.add(marker+name);for(const suffix of suffixes.slice(0,5))inputs.add(marker+name+suffix)}
 for(const suffix of suffixes)inputs.add(marker+'a'+suffix);
}
let state=0x571d2a11;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>16)%n};
const alphabet=['a','Z','0','9','_',':','@','$','?','(',')',' ','\t','\n','\v','\0','😀','é','\ud800','\udc00'];
for(let i=0;i<300;i++){
 let value=['?',':','@','$',''][pick(5)],len=pick(10);
 for(let j=0;j<len;j++)value+=alphabet[pick(alphabet.length)];inputs.add(value);
}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function marker(value){return {'?':'Question',':':'Colon','@':'At','$':'Dollar'}[value[0]]}
const cases=[...inputs].map(input=>{
 let accepted=false,value;
 try{value=parser.parse(input,{startRule:'parameter_token'});accepted=true}catch(error){if(!(error instanceof parser.SyntaxError))throw error}
 if(accepted){assert.equal(typeof value,'string');assert.equal(value,input);assert(marker(value));return {units:units(input),accepted,marker:marker(value),output:units(value)}}
 return {units:units(input),accepted};
});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
let blood='// Exact independent Peggy 5.1.1 token oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex\n\npriv struct ParameterCase{input:Vec<u16>,marker:Option<ParameterMarker>}\n';
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
blood+='priv fn parameter_case_groups()->u64{'+groups.length+'u64}\npriv fn parameter_cases(group:u64)->Vec<ParameterCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>parameter_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn parameter_group_'+i+'()->Vec<ParameterCase>{[\n'+g.map(c=>'    ParameterCase{input:'+arr(c.units)+',marker:'+(c.accepted?'.Some(.'+c.marker+')':'.None')+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url));
const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(sqlite.closure),cases},null,2)+'\n';
for(const [file,text] of [[resolve(dir,'capture.peggy'),sqlite.closure],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/parameter_reference.blood'),blood]]){
 if(mode==='--write')writeFileSync(file,text);else assert.equal(readFileSync(file,'utf8'),text);
}
console.log(JSON.stringify({rules:sqlite.rules.length,postgresRules:postgres.rules.length,cases:cases.length,accepted:cases.filter(c=>c.accepted).length,rejected:cases.filter(c=>!c.accepted).length,closureSha256:sha(sqlite.closure),jsonSha256:sha(json),bloodSha256:sha(blood)}));
