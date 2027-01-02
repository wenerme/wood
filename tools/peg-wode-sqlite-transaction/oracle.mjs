import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check']=process.argv.slice(2);
assert(checkout&&peggyRoot&&['--check','--write'].includes(mode));
const peggy=createRequire(import.meta.url)(resolve(peggyRoot));
assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);
const base='packages/wener-miniquery/src/sqlite/';
function source(p,expected){const path=base+p;assert.equal(git('rev-parse',revision+':'+path),expected);const b=readFileSync(resolve(checkout,path));assert.equal(blob(b),expected);return b.toString('utf8')}
const write=source('grammar/write.peggy','95d570919840e0657766e45b026aba7ce57807ea');
const tokens=source('grammar/tokens.peggy','6bc3ed3290bbe45a143b567d7ec05102627aa5e1');
const syntax=source('syntax.ts','52a96d1461c8cc85a239ceed449334cb68c3721b');
const query=source('grammar/query.peggy','9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc');
const names=source('names.ts','48be9abce429e7e9b9915919d9d17c99d1da57f4');
const formatting=source('write/format.ts','16955a79d7cd32685a14476fea3cb164293df276');
const starts=['WriteBegin','WriteCommit','WriteRollback','WriteSavepoint','WriteRelease'];
const ruleMap=new Map();
for(const [path,text] of [['grammar/write.peggy',write],['grammar/tokens.peggy',tokens]]){
 const ast=peggy.parser.parse(text,{reservedWords:peggy.RESERVED_WORDS});
 for(const rule of ast.rules)ruleMap.set(rule.name,{path,text,rule});
}
const visited=new Set(),allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','rule_ref','simple_not','simple_and','any','semantic_and','group','optional']);
function walk(name){if(visited.has(name))return;visited.add(name);assert(ruleMap.has(name));visit(ruleMap.get(name).rule.expression)}
function visit(n){assert(allowed.has(n.type),n.type);if(n.type==='rule_ref')walk(n.name);if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
starts.forEach(walk);
const spans=[...ruleMap.values()].filter(x=>visited.has(x.rule.name)).map(({path,text,rule:r})=>({path,name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure='Transaction = '+starts.join(' / ')+'\n'+spans.map(x=>x.source).join('');
const local=peggy.parser.parse(closure,{reservedWords:peggy.RESERVED_WORDS});
const reviewed=new Map([
 [' return { name }; ',['action','hook_name_raw',['name']]],
 [` return { name: content.replaceAll('""', '"'), quote: '"' }; `,['action','hook_name_double',['content']]],
 [" return { name: content.replaceAll('``', '`'), quote: '`' }; ",['action','hook_name_backtick',['content']]],
 [" return { name, quote: '[' }; ",['action','hook_name_bracket',['name']]],
 [' return name; ',['action','hook_text',['name']]],
 [' return isSqliteBareIdentifier(name); ',['positive_predicate','hook_allowed',['name']]],
 [" return { name, quote: \"'\" }; ",['action','hook_name_single',['name']]],
 [" return body.replaceAll(\"''\", \"'\"); ",['action','hook_string',['body']]],
 ["\n      return at(omit({ type: 'Begin', mode, transaction }));\n    ",['action','hook_begin',['mode','transaction']]],
 ["\n      return at(omit({ type: 'Commit', transaction }));\n    ",['action','hook_commit',['transaction']]],
 ["\n      return at(omit({ type: 'Rollback', transaction, savepoint }));\n    ",['action','hook_rollback',['transaction','savepoint']]],
 [" return at({ type: 'Savepoint', name }); ",['action','hook_savepoint',['name']]],
 [" return at({ type: 'Release', name }); ",['action','hook_release',['name']]],
 [" return name ?? true; ",['action','hook_transaction',['name']]],
 [" return keyword.toUpperCase(); ",['action','hook_mode',['keyword']]],
]);
const bindings=[];
function bind(n){if(n.type==='action'||n.type==='semantic_and'){const v=reviewed.get(n.code);assert(v,'unreviewed '+n.code);const [kind,function_name,labels]=v;const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');bindings.push({kind,start,end,expected_body:n.code,function_name,labels})}if(n.expression)bind(n.expression);for(const e of n.elements??[])bind(e);for(const e of n.alternatives??[])bind(e)}
local.rules.forEach(r=>bind(r.expression));assert.equal(bindings.length,reviewed.size);
const helper=syntax.slice(syntax.indexOf('const reserved ='),syntax.indexOf('\nconst decimal ='));
assert.equal(sha(helper),'86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57');
const helperJS=helper.replace('export function isSqliteBareIdentifier(name: string): boolean','function isSqliteBareIdentifier(name)').replace('export function asciiUpper(text: string): string','function asciiUpper(text)');
const at= query.slice(query.indexOf('  const withLocations'),query.indexOf('  function spanBetween'));
const f1=names.slice(names.indexOf('export function quoteSqliteString'),names.indexOf('/** A bare date keyword'));
const f2=formatting.slice(formatting.indexOf("\t\tcase 'Begin':"),formatting.indexOf('\nfunction withPrefix'));
const f3=formatting.slice(formatting.indexOf('function formatTransaction('),formatting.indexOf('\n}',formatting.indexOf('function formatTransaction('))+2);
const fmtJS=f1.replace('export function quoteSqliteString(value: string): string','function quoteSqliteString(value)').replace('export function formatSqliteIdentifier({ name, quote }: SqliteIdentifier): string','function formatSqliteIdentifier({ name, quote })')+'\n'+f3.replace('function formatTransaction(transaction?: true | SqliteIdentifier): string','function formatTransaction(transaction)')+'\nfunction formatStatement(statement){switch(statement.type){\n'+f2;
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n{\n'+at+'\n}\n'+closure,{allowedStartRules:['Transaction']});
const format=new Function(helperJS+'\n'+fmtJS+'\nreturn formatStatement')();
const cases=new Set(['BEGIN','begin deferred','END','ROLLBACK','SAVEPOINT a','RELEASE a','BEGIN TRANSACTION','BEGIN IMMEDIATE TRANSACTION x','ROLLBACK TRANSACTION TO SAVEPOINT x','ROLLBACK TO x','BEGIN TRANSACTION TO','BEGIN;','BEGIN ',' BEGIN','COMMIT TRANSACTION a TO b','SELECT 1','PRAGMA x','RELEASE SAVEPOINT','ROLLBACK TO','SAVEPOINT a.b','SAVEPOINT \0']);
const nameset=['a','x','TO','TRANSACTION','SELECT','"TO"','"a""b"','[]','`a``b`',"'a''b'",'😀','\ud800','"\udc00"','a\ufeff','\ufeffa','"\0"','a$1',''];
for(const sep of [' ','/*x*/','--x\n','\ufeff',''])for(const name of nameset){
 for(const prefix of ['SAVEPOINT','RELEASE','RELEASE SAVEPOINT','ROLLBACK TO','ROLLBACK TRANSACTION','ROLLBACK TRANSACTION TO SAVEPOINT','BEGIN TRANSACTION','END TRANSACTION'])cases.add(prefix+sep+name);
}
for(const mode of ['deferred','IMMEDIATE','exclusive','DEFERREDx',''])for(const sep of [' ','/*x*/','--x\n',''])for(const suffix of ['',' TRANSACTION',' TRANSACTION x',' TO x'])cases.add('BEGIN'+sep+mode+suffix);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const records=[...cases].map(input=>{let ast;try{ast=parser.parse(input,{locations:true})}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{input:units(input),ast:null,formatted:null}}const formatted=format(ast);const reparsed=parser.parse(formatted);const {loc,...bare}=ast;assert.deepEqual(reparsed,bare);return{input:units(input),ast,formatted:units(formatted)}});

const arr=values=>'['+values.map(v=>v+'u16').join(',')+']';
const quotes={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
const signature=node=>{
 const result=[['Begin','Commit','Rollback','Savepoint','Release'].indexOf(node.type)];
 const token=v=>{if(!v){result.push(0);return}result.push(1,['Bare','Double','Backtick','Bracket','Single'].indexOf(quotes[v.quote]),v.name.length,...units(v.name))};
 if(node.type==='Begin')result.push([undefined,'DEFERRED','IMMEDIATE','EXCLUSIVE'].indexOf(node.mode));
 if(['Begin','Commit','Rollback'].includes(node.type)){if(node.transaction===true)result.push(1);else if(node.transaction===undefined)result.push(0);else{result.push(2);token(node.transaction)}}
 if(node.type==='Rollback')token(node.savepoint);
 if(['Savepoint','Release'].includes(node.type))token(node.name);
 return result;
};
const groups=[];for(let i=0;i<records.length;i+=32)groups.push(records.slice(i,i+32));
let blood='// Exact pinned Peggy 5.1.1 and Wode formatter oracle; do not hand edit.\nnamespace wood.lang.sqlite.transaction\npriv struct Case { input:Vec<u16>, signature:Option<Vec<u16>>, formatted:Option<Vec<u16>> }\n';
blood+='priv fn case_groups()->u64{'+groups.length+'u64}\npriv fn cases(group:u64)->Vec<Case>{match group{\n';
for(let i=0;i<groups.length;i++)blood+=' '+i+'u64=>group_'+i+'(),\n';
blood+=' _=>[],\n}}\n';
for(let i=0;i<groups.length;i++){blood+='priv fn group_'+i+'()->Vec<Case>{[\n';for(const c of groups[i])blood+=' Case{input:'+arr(c.input)+',signature:'+(c.ast?'.Some('+arr(signature(c.ast))+')':'.None')+',formatted:'+(c.ast?'.Some('+arr(c.formatted)+')':'.None')+'},\n';blood+=']}\n'}
const dir=dirname(fileURLToPath(import.meta.url));
const origin={revision,peggyVersion:peggy.VERSION,syntheticRule:'Transaction',spans,closureSha256:sha(closure),helpers:{at:sha(at),identifier:sha(helper),formatter:sha(f1+f2+f3)},bindings};
for(const [name,out] of [['transaction.peggy',closure],['bindings.json',JSON.stringify({version:2,bindings},null,2)+'\n'],['origin.json',JSON.stringify(origin,null,2)+'\n'],['cases.json',JSON.stringify(records,null,2)+'\n'],['../../pkg/lang/sqlite/transaction/reference.blood',blood]]){if(mode==='--write')writeFileSync(resolve(dir,name),out);else assert.equal(readFileSync(resolve(dir,name),'utf8'),out)}
console.log(JSON.stringify({rules:spans.length+1,bindings:bindings.length,cases:records.length,accepted:records.filter(c=>c.ast).length,closureSha256:sha(closure)}));
