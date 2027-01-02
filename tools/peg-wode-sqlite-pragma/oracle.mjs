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
const ruleMap=new Map();
for(const [path,text] of [['grammar/write.peggy',write],['grammar/tokens.peggy',tokens]]){
 const ast=peggy.parser.parse(text,{reservedWords:peggy.RESERVED_WORDS});
 for(const rule of ast.rules)ruleMap.set(rule.name,{path,text,rule});
}
const visited=new Set(),allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','rule_ref','simple_not','simple_and','any','semantic_and','group','optional']);
function walk(name){if(visited.has(name))return;visited.add(name);assert(ruleMap.has(name));visit(ruleMap.get(name).rule.expression)}
function visit(n){assert(allowed.has(n.type),n.type);if(n.type==='rule_ref')walk(n.name);if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
walk('WritePragma');
const spans=[...ruleMap.values()].filter(x=>visited.has(x.rule.name)).map(({path,text,rule:r})=>({path,name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure=spans.map(x=>x.source).join('');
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
 [' return second ? [first, second] : [first]; ',['action','hook_qualified',['first','second']]],
 [" return (sign ?? '') + n; ",['action','hook_signed',['sign','n']]],
 ["\n      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');\n      return value;\n    ",['action','hook_number',['value']]],
 ["\n      return at({ type: 'Pragma', name, ...argument });\n    ",['action','hook_pragma',['name','argument']]],
 [" return { style: '=', value }; ",['action','hook_equals',['value']]],
 [" return { style: '()', value }; ",['action','hook_parens',['value']]],
 [" return !value.includes('_'); ",['positive_predicate','hook_no_underscore',['value']]],
 [" return at({ type: 'PragmaNumber', value }); ",['action','hook_value_number',['value']]],
 [" return at({ type: 'PragmaName', name }); ",['action','hook_value_name',['name']]],
]);
const bindings=[];
function bind(n){if(n.type==='action'||n.type==='semantic_and'){const v=reviewed.get(n.code);assert(v,'unreviewed '+n.code);let [kind,function_name,labels]=v;const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');bindings.push({kind,start,end,expected_body:n.code,function_name,labels})}if(n.expression)bind(n.expression);for(const e of n.elements??[])bind(e);for(const e of n.alternatives??[])bind(e)}
local.rules.forEach(r=>bind(r.expression));assert.equal(bindings.length,reviewed.size+1); // identical { name } action in Identifier and WritePragmaName
const helper=syntax.slice(syntax.indexOf('const reserved ='),syntax.indexOf('\nconst decimal ='));
assert.equal(sha(helper),'86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57');
const helperJS=helper.replace('export function isSqliteBareIdentifier(name: string): boolean','function isSqliteBareIdentifier(name)').replace('export function asciiUpper(text: string): string','function asciiUpper(text)');
const numberHelper=syntax.slice(syntax.indexOf('const decimal ='),syntax.indexOf('\nexport const sqlitePrecedence'));
assert.equal(sha(numberHelper),'1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41');
const numberJS=numberHelper.replace('export function isSqliteNumber(token: string): boolean','function isSqliteNumber(token)');
const at=query.slice(query.indexOf('  const withLocations'),query.indexOf('  function spanBetween'));
const f1=names.slice(names.indexOf('export function quoteSqliteString'),names.indexOf('/** A bare date keyword'));
const f2=names.slice(names.indexOf('export function formatSqliteName'),names.indexOf('export function formatSqliteTypeName'));
const f3=formatting.slice(formatting.indexOf("\t\tcase 'Pragma':"),formatting.indexOf("\t\tcase 'Begin':"));
const f4=formatting.slice(formatting.indexOf('function formatObjectName('),formatting.indexOf('\n}',formatting.indexOf('function formatObjectName('))+2);
const fmtJS=f1.replace('export function quoteSqliteString(value: string): string','function quoteSqliteString(value)').replace('export function formatSqliteIdentifier({ name, quote }: SqliteIdentifier): string','function formatSqliteIdentifier({ name, quote })')+'\n'+f2.replace('export function formatSqliteName(name: SqliteName): string','function formatSqliteName(name)')+'\n'+f4.replace('function formatObjectName(name: SqliteName): string','function formatObjectName(name)')+'\nfunction formatStatement(statement){switch(statement.type){\n'+f3.replace('let argument: string','let argument')+'\n}}';
const parser=peggy.generate('{{\n'+helperJS+'\n'+numberJS+'\n}}\n{\n'+at+'\n}\n'+closure,{allowedStartRules:['WritePragma']});
const format=new Function(helperJS+'\n'+numberJS+'\n'+fmtJS+'\nreturn formatStatement')();
const inputs=new Set(['PRAGMA','PRAGMA main.user_version = 3','PRAGMA main.table_info(\'t\')','PRAGMA user_version = +0xA','PRAGMA foreign_keys(ON, OFF)','PRAGMA user_version = 1_000','PRAGMA user_version = 0xF_F','PRAGMA cache_size = -2','PRAGMA name','PRAGMA name;','PRAGMA name ',' PRAGMA name','PRAGMA name()', 'PRAGMA name=','PRAGMA name(a)','PRAGMA name(\0)','PRAGMA main.name.extra=1','PRAGMA name=0x10000000000000000','PRAGMA name=0x10000000000000000!','PRAGMA name=0x10000000000000000x','BEGIN','SELECT 1']);
const args=['a','ON','delete','Default','SELECT','OFF','true','FALSE','NULL','"ON"','[a b]','`a``b`',"'a''b'",'"\ud800"','😀','\udc00','\ufeffa','a\ufeff','', '0','-0','+2','-/*_*/2','-\n2','0xA','-0Xdead','0x0000000000000000000','0xF_F','1_2','1.5','.5','1e-2','1e','1__2','-','0x10000000000000000','1\0','1,2'];
for(const arg of args)for(const sep of [' ','/*x*/','--x\n','\ufeff',''])for(const style of ['equals','parens']){
 inputs.add(style==='equals'?'PRAGMA main.name'+sep+'='+sep+arg:'PRAGMA name'+sep+'('+sep+arg+sep+')');
}
const identifiers=['a','main','select','ON','"SELECT"','"a""b"','[]','`a``b`',"'a''b'",'😀','\ud800','"\udc00"','a\ufeff','\ufeffa','"\0"','a$1',''];
for(const name of identifiers)for(const sep of [' ','/*x*/','--x\n','\ufeff',''])for(const suffix of ['',' . a',' = 3','(on)'])inputs.add('PRAGMA'+sep+name+suffix);
for(const name of identifiers)for(const suffix of ['','(DELETE)','=1'])inputs.add('PRAGMA a.'+name+suffix);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const records=[...inputs].map(input=>{let ast;try{ast=parser.parse(input,{locations:true})}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{input:units(input),status:e.message==='invalid SQLite numeric literal'?'InvalidLiteral':'Mismatch'}}const formatted=format(ast);const reparsed=parser.parse(formatted);const {loc,...bare}=ast;if(bare.value){const {loc:ignored,...v}=bare.value;bare.value=v}assert.deepEqual(reparsed,bare);return{input:units(input),status:'Accepted',ast,formatted:units(formatted)}});
const arr=values=>'['+values.map(v=>v+'u16').join(',')+']';
const quotes={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
const signature=node=>{
 const result=[node.name.length];
 const token=v=>{result.push(['Bare','Double','Backtick','Bracket','Single'].indexOf(quotes[v.quote]),v.name.length,...units(v.name))};
 node.name.forEach(token);
 if(node.value===undefined){result.push(0);return result}
 result.push(node.style==='='?1:2);
 if(node.value.type==='PragmaNumber'){result.push(1,node.value.value.length,...units(node.value.value))}
 else {result.push(2);token(node.value.name)}
 return result;
};
const groups=[];for(let i=0;i<records.length;i+=32)groups.push(records.slice(i,i+32));
let blood='// Exact pinned Peggy 5.1.1 and Wode formatter oracle; do not hand edit.\nnamespace wood.lang.sqlite.pragma\npriv enum Expected { Mismatch, InvalidLiteral, Accepted{signature:Vec<u16>,formatted:Vec<u16>,value_loc:Option<wood.lang.sqlite.lex.literal.Span>} }\npriv struct Case { input:Vec<u16>, expected:Expected }\n';
blood+='priv fn case_groups()->u64{'+groups.length+'u64}\npriv fn cases(group:u64)->Vec<Case>{match group{\n';
for(let i=0;i<groups.length;i++)blood+=' '+i+'u64=>group_'+i+'(),\n';
blood+=' _=>[],\n}}\n';
for(let i=0;i<groups.length;i++){blood+='priv fn group_'+i+'()->Vec<Case>{[\n';for(const c of groups[i]){const loc=c.ast?.value?.loc;blood+=' Case{input:'+arr(c.input)+',expected:'+(c.status==='Accepted'?'.Accepted{signature:'+arr(signature(c.ast))+',formatted:'+arr(c.formatted)+',value_loc:'+(loc?'.Some(wood.lang.sqlite.lex.literal.Span{start:'+loc.start+'u64,end:'+loc.end+'u64})':'.None')+'}':'.'+c.status)+'},\n';}blood+=']}\n'}
const dir=dirname(fileURLToPath(import.meta.url));
const origin={revision,peggyVersion:peggy.VERSION,spans,closureSha256:sha(closure),helpers:{at:sha(at),identifier:sha(helper),number:sha(numberHelper),formatter:sha(f1+f2+f3+f4)},bindings};
for(const [name,out] of [['pragma.peggy',closure],['bindings.json',JSON.stringify({version:2,bindings},null,2)+'\n'],['origin.json',JSON.stringify(origin,null,2)+'\n'],['cases.json',JSON.stringify(records,null,2)+'\n'],['../../pkg/lang/sqlite/pragma/reference.blood',blood]]){if(mode==='--write')writeFileSync(resolve(dir,name),out);else assert.equal(readFileSync(resolve(dir,name),'utf8'),out)}
console.log(JSON.stringify({rules:spans.length,bindings:bindings.length,cases:records.length,accepted:records.filter(c=>c.status==='Accepted').length,mismatch:records.filter(c=>c.status==='Mismatch').length,invalid:records.filter(c=>c.status==='InvalidLiteral').length,closureSha256:sha(closure)}));
