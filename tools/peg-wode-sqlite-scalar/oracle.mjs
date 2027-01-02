// Reference projection of exact original Wode PrimaryExpr scalar alternatives.
// This is not the entire PrimaryExpr or a SQL parser.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check',baseRoot=resolve(dirname(fileURLToPath(import.meta.url)),'../..')]=process.argv.slice(2);
assert(checkout&&peggyRoot&&['--check','--write'].includes(mode));
const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const blob=bytes=>crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);
function source(path,expected){assert.equal(git('rev-parse',revision+':'+path),expected);const b=readFileSync(resolve(checkout,path));assert.equal(blob(b),expected);return b.toString('utf8')}
const prefix='packages/wener-miniquery/src/sqlite/';
const tokensPath=prefix+'grammar/tokens.peggy',tokensBlob='6bc3ed3290bbe45a143b567d7ec05102627aa5e1',exprPath=prefix+'grammar/expressions.peggy',exprBlob='3026165a61314f3e4a93fb0741094ef7a1eec823';
const toks=source(tokensPath,tokensBlob),expr=source(exprPath,exprBlob);
const astT=peggy.parser.parse(toks,{grammarSource:tokensPath,reservedWords:peggy.RESERVED_WORDS}),astE=peggy.parser.parse(expr,{grammarSource:exprPath,reservedWords:peggy.RESERVED_WORDS});
const primary=astE.rules.find(r=>r.name==='PrimaryExpr');assert(primary);const candidates=primary.expression.alternatives;
const allowedRefs=new Set(['BlobLiteral','NumberLiteral','Parameter','StringLiteral']);
const nullAction=" return at({ type: 'Literal', kind: 'null', value: null }); ";
const dateAction="\n      return at({ type: 'Keyword', name: name.toUpperCase() });\n    ";
const selected=candidates.filter(n=>(n.type==='rule_ref'&&allowedRefs.has(n.name))||(n.type==='action'&&[nullAction,dateAction].includes(n.code)));
assert.deepEqual(selected.map(n=>n.name??(n.code===nullAction?'E_NULL action':'CURRENT_DATE_TIME action')),['BlobLiteral','NumberLiteral','Parameter','E_NULL action','CURRENT_DATE_TIME action','StringLiteral']);
const audited=new Set([nullAction,dateAction,
 " return at({ type: 'Literal', kind: 'blob', value }); "," return at({ type: 'Literal', kind: 'number', value }); "," return at({ type: 'Parameter', token }); "," return at({ type: 'Literal', kind: 'string', value }); ",
 ' return body.replaceAll("\'\'", "\'"); ',"\n      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');\n      return value;\n    "]);
const allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','optional','rule_ref','simple_not','group']);
const entries=[...astT.rules.map(rule=>({rule,text:toks,path:tokensPath,blob:tokensBlob})),...astE.rules.map(rule=>({rule,text:expr,path:exprPath,blob:exprBlob}))];const names=new Map(),visited=new Set(),actions=[];
for(const x of entries){assert(!names.has(x.rule.name),x.rule.name);names.set(x.rule.name,x)}
function walk(name){if(visited.has(name))return;visited.add(name);assert(names.has(name),name);visit(names.get(name).rule.expression)}
function visit(n){assert(allowed.has(n.type),`unreviewed node ${n.type}`);if(n.type==='rule_ref')walk(n.name);if(n.type==='action'){assert(audited.has(n.code),`unreviewed action ${n.code}`);actions.push(n.code)}if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
for(const n of selected)visit(n);assert.equal(actions.length,8);assert.equal(new Set(actions).size,8);
const span=(n,text,path,blob,name)=>{const start=n.location.start.offset,end=n.location.end.offset;return{name,path,blob,start,end,unit:'utf16',source:text.slice(start,end)}};
const alternatives=selected.map(n=>span(n,expr,exprPath,exprBlob,n.name??(n.code===nullAction?'E_NULL action':'CURRENT_DATE_TIME action')));
const rules=entries.filter(e=>visited.has(e.rule.name)).map(e=>span(e.rule,e.text,e.path,e.blob,e.rule.name));
const closure='ScalarSubset = '+alternatives.map(s=>s.source).join('\n  / ')+'\n'+rules.map(s=>s.source).join('');
const nullRules=rules.filter(s=>['ident_part','E_NULL'].includes(s.name));assert.equal(nullRules.length,2);const nullClosure=nullRules.map(s=>s.source).join('');
const syntaxPath=prefix+'syntax.ts',syntaxBlob='52a96d1461c8cc85a239ceed449334cb68c3721b',syntax=source(syntaxPath,syntaxBlob);const ns=syntax.indexOf('const decimal ='),ne=syntax.indexOf('\nexport const sqlitePrecedence'),helper=syntax.slice(ns,ne);assert.equal(sha(helper),'1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41');const helperJS=helper.replace('export function isSqliteNumber(token: string): boolean','function isSqliteNumber(token)');
const queryPath=prefix+'grammar/query.peggy',queryBlob='9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc',query=source(queryPath,queryBlob);const as=query.indexOf('  const withLocations ='),ae=query.indexOf('\n  function omit('),atHelper=query.slice(as,ae);assert.equal(sha(atHelper),'ebc7f7a4f5fa19cf15bb02dd3f42abe2cd3927c02ae535e6d8ce60544403dd78');
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n{\n'+atHelper+'\n}\n'+closure,{allowedStartRules:['ScalarSubset']});
const nullParser=peggy.generate(nullClosure,{allowedStartRules:['E_NULL']});
const inputs=new Set(['','NULL','null','nUlL','NULLx','NULL$','NULLé','NULL😀','NULL\0','NULL ',' NULL','TRUE','FALSE','-1','+1','1','0x10000000000000000','0x10000000000000000!','0x10000000000000000x','1_2.3E-4','.5','0X00ff','x\'00\'','X\'\'','x\'0\'','x\'ff\'x',"'a''b'","'\ud800'","'a' 'b'",'@x','$x::y(tag)','?123','?x',':\ud800','CURRENT_DATE','Current_Time','CURRENT_TIMESTAMP','CURRENT_TIME()','current_date\n','x','identifier','"name"','[name]','(1)','foo()','SELECT','1+2','1;','/*x*/1','\n1']);
const prior=[['number','7412ace94e54ecacfa403f84a3cded06c9bf91496995f83ea75c0ec0e0d76fc4'],['parameter','91c93bbe54d1c06d21ee5e3a292ac1ec4aec54024fb84c158f236f876213e11a'],['string','d8060c9b62a755ac79d27feafb5b1118b4f2955e6bf601eb1f6c44ebd0e01a9d'],['literal','348dc4bb1c7597166cd50404d0e9ba2a63bca5c22e5c1df9a236d15aea01151f']];
for(const [scope,hash] of prior){const b=readFileSync(resolve(baseRoot,`tools/peg-wode-sqlite-${scope}/cases.json`));assert.equal(sha(b),hash);const d=JSON.parse(b);for(let i=0;i<d.cases.length;i+=5)inputs.add(String.fromCharCode(...d.cases[i].units));}
for(let i=0;i<128;i++){const c=String.fromCharCode(i);inputs.add(c);inputs.add('NULL'+c)}
for(const suffix of ['é','😀','\ud800','\udc00','\ufeff','\u00a0','\n','!'])inputs.add('null'+suffix);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function attempt(input,locations){try{return{status:'Accepted',value:parser.parse(input,{startRule:'ScalarSubset',locations})}}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{status:e.message==='invalid SQLite numeric literal'?'InvalidLiteral':'Mismatch'}}}
function normalize(v){if(v.type==='Literal'){if(v.kind==='null'){assert.equal(v.value,null);return{kind:'Null',payload:[]}}assert.equal(typeof v.value,'string');return{kind:{number:'Number',blob:'Blob',string:'String'}[v.kind],payload:units(v.value)}}if(v.type==='Parameter')return{kind:'Parameter',payload:units(v.token)};assert.equal(v.type,'Keyword');return{kind:'Keyword',payload:units(v.name)}}
const cases=[...inputs].map(input=>{const a=attempt(input,false),b=attempt(input,true);assert.equal(a.status,b.status);let n=false;try{nullParser.parse(input,{startRule:'E_NULL'});n=true}catch(e){if(!(e instanceof nullParser.SyntaxError))throw e}if(a.status!=='Accepted'){assert(!n);return{units:units(input),status:a.status}}assert.deepEqual(b.value,{...a.value,loc:{start:0,end:input.length}});assert.equal(n,a.value.kind==='null');return{units:units(input),status:'Accepted',...normalize(a.value),loc:b.value.loc}});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';let blood='// Exact independent Peggy scalar-subset projection oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex.scalar\n\n@derive(Copy)\npriv enum ExpectedKind{Number,Blob,String,Parameter,Null,Keyword}\npriv enum Expected{Mismatch,InvalidLiteral,Accepted{kind:ExpectedKind,payload:Vec<u16>}}\npriv struct ScalarCase{input:Vec<u16>,expected:Expected}\n';
const groups=[];for(let i=0;i<cases.length;i+=40)groups.push(cases.slice(i,i+40));blood+='priv fn scalar_case_groups()->u64{'+groups.length+'u64}\npriv fn scalar_cases(group:u64)->Vec<ScalarCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>scalar_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';groups.forEach((g,i)=>blood+='priv fn scalar_group_'+i+'()->Vec<ScalarCase>{[\n'+g.map(c=>'    ScalarCase{input:'+arr(c.units)+',expected:'+(c.status==='Accepted'?'.Accepted{kind:.'+c.kind+',payload:'+arr(c.payload)+'}':'.'+c.status)+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url)),json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),nullClosureSha256:sha(nullClosure),prior,cases},null,2)+'\n';const origin={revision,peggyVersion:peggy.VERSION,projection:'only selected original PrimaryExpr scalar alternatives; synthetic ScalarSubset wrapper',alternatives,rules,closureSha256:sha(closure),nullClosureSha256:sha(nullClosure),helpers:[{path:syntaxPath,blob:syntaxBlob,start:ns,end:ne,sha256:sha(helper)},{path:queryPath,blob:queryBlob,start:as,end:ae,sha256:sha(atHelper)}]};
for(const [file,out] of [[resolve(dir,'scalar_reference.peggy'),closure],[resolve(dir,'null.peggy'),nullClosure],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/scalar_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out)}
console.log(JSON.stringify({rules:rules.length,actions:actions.length,cases:cases.length,checks:cases.length*3,accepted:cases.filter(c=>c.status==='Accepted').length,mismatch:cases.filter(c=>c.status==='Mismatch').length,invalid:cases.filter(c=>c.status==='InvalidLiteral').length,byKind:Object.fromEntries(['Number','Blob','String','Parameter','Null','Keyword'].map(k=>[k,cases.filter(c=>c.kind===k).length])),closureSha256:sha(closure),nullClosureSha256:sha(nullClosure),jsonSha256:sha(json),bloodSha256:sha(blood)}));
