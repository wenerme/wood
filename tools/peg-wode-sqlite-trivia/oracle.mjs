// Actual Wode SQL source extraction and action-free SQLite trivia oracle.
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
const allowed=new Set(['choice','sequence','text','group','class','literal','one_or_more','zero_or_more','optional','rule_ref','labeled','simple_not','simple_and','any']);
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
const starts=['_','__','white','line_comment','block_comment'];
const sqlite=describe('sqlite',starts);
assert.deepEqual(sqlite.rules.map(r=>r.name),starts);
const origin={revision,peggyVersion:peggy.VERSION,sqlite:{...sqlite,closureSha256:sha(sqlite.closure)}};
const parser=peggy.generate(sqlite.closure,{allowedStartRules:starts});
const inputs=new Set(['',' ','\t','\r','\n','\f','\v','\ufeff','\u00a0','\u2000','\0','--','--a','--a\n','--a\r','--\0','--a\0','--😀','--\ud800','/*','/**/','/**','/*x','/*x\n','/*x\0','/*\0*/','/*x*/','/*x*/x','/*x*//**/','/*x/*y*/','/*x/*y*/*/','/*x*/ -- a','/*x*/\n -- a',' /*a*/ \t --b','/* */x','\r\n','--\r\n','--a\n--b','--a\n/*b*/','--a\n/*b','-','/','x','--\u2028x','/*😀*/','/*\ud800*/','/*\udc00*/','/*\n*/','/*\r*/','/*\t*/','/*\u00a0*/','/*\ufeff*/']);
const parts=[' ','\t','\r','\n','\f','\v','\ufeff','\u00a0','--','--a','--a\n','/*','/**/','/*x','/*x*/','/*x\0','x','😀','\ud800'];
for(const a of parts)for(const b of parts)inputs.add(a+b);
let state=0xf321881c;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>16)%n};
const alphabet=['/','*','-','a',' ','\t','\n','\r','\f','\v','\0','😀','\ud800','\udc00'];
for(let i=0;i<260;i++){
 let value=['','--','/*',' '][pick(4)],len=pick(12);
 for(let j=0;j<len;j++)value+=alphabet[pick(alphabet.length)];inputs.add(value);
}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const cases=[...inputs].map(input=>{
 const matches=starts.map(startRule=>{try{parser.parse(input,{startRule});return true}catch(error){if(!(error instanceof parser.SyntaxError))throw error;return false}});
 return {units:units(input),matches};
});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
let blood='// Exact independent Peggy 5.1.1 trivia recognition oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex\n\npriv struct TriviaCase{input:Vec<u16>,matches:Vec<bool>}\n';
const groups=[];for(let i=0;i<cases.length;i+=40)groups.push(cases.slice(i,i+40));
blood+='priv fn trivia_case_groups()->u64{'+groups.length+'u64}\npriv fn trivia_cases(group:u64)->Vec<TriviaCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>trivia_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn trivia_group_'+i+'()->Vec<TriviaCase>{[\n'+g.map(c=>'    TriviaCase{input:'+arr(c.units)+',matches:['+c.matches.join(',')+']},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url));
const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(sqlite.closure),starts,cases},null,2)+'\n';
for(const [file,text] of [[resolve(dir,'trivia.peggy'),sqlite.closure],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/trivia_reference.blood'),blood]]){
 if(mode==='--write')writeFileSync(file,text);else assert.equal(readFileSync(file,'utf8'),text);
}
console.log(JSON.stringify({rules:sqlite.rules.length,cases:cases.length,checks:cases.length*starts.length,acceptedByRule:starts.map((_,i)=>cases.filter(c=>c.matches[i]).length),closureSha256:sha(sqlite.closure),jsonSha256:sha(json),bloodSha256:sha(blood)}));
