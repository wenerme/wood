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
const ddl=source('grammar/ddl.peggy','a0499c3942889d8f40ece8af2dbc3cd02cbaa384');
const tokens=source('grammar/tokens.peggy','6bc3ed3290bbe45a143b567d7ec05102627aa5e1');
const syntax=source('syntax.ts','52a96d1461c8cc85a239ceed449334cb68c3721b');
const query=source('grammar/query.peggy','9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc');
const names=source('names.ts','48be9abce429e7e9b9915919d9d17c99d1da57f4');
const formatting=source('ddl/format.ts','02b3102f44eea70a6117cc50aabe56ddba61a399');
const ruleMap=new Map();
for(const [path,text] of [['grammar/ddl.peggy',ddl],['grammar/tokens.peggy',tokens]]){
 const ast=peggy.parser.parse(text,{reservedWords:peggy.RESERVED_WORDS});
 for(const rule of ast.rules)ruleMap.set(rule.name,{path,text,rule});
}
const visited=new Set(),allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','rule_ref','simple_not','simple_and','any','semantic_and','group','optional','repeated']);
function walk(name){if(visited.has(name))return;visited.add(name);assert(ruleMap.has(name));visit(ruleMap.get(name).rule.expression)}
function visit(n){assert(allowed.has(n.type),n.type);if(n.type==='rule_ref')walk(n.name);if(n.expression)visit(n.expression);if(n.delimiter)visit(n.delimiter);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
walk('DdlReferences');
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
 [" return at({ type: 'ForeignKeyMatch', name }); ",['action','hook_match',['name']]],
 [" return at({ type: 'ForeignKeyOn', event: event.toUpperCase(), action }); ",['action','hook_on',['event','action']]],
 [" return 'SET NULL'; ",['action','hook_set_null',[]]],
 [" return 'SET DEFAULT'; ",['action','hook_set_default',[]]],
 [" return 'NO ACTION'; ",['action','hook_no_action',[]]],
 [" return action.toUpperCase(); ",['action','hook_action',['action']]],
 [" return omit({ deferrable: negated === null, initially }); ",['action','hook_deferral',['negated','initially']]],
 [" return state.toUpperCase(); ",['action','hook_state',['state']]],
 [" return at(omit({ type: 'ForeignKeyClause', table, columns, clauses, deferral })); ",['action','hook_references',['table','columns','clauses','deferral']]],
]);
const bindings=[];
function bind(n){if(n.type==='action'||n.type==='semantic_and'){const v=reviewed.get(n.code);assert(v,'unreviewed '+n.code);let [kind,function_name,labels]=v;const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');bindings.push({kind,start,end,expected_body:n.code,function_name,labels})}if(n.expression)bind(n.expression);if(n.delimiter)bind(n.delimiter);for(const e of n.elements??[])bind(e);for(const e of n.alternatives??[])bind(e)}
local.rules.forEach(r=>bind(r.expression));assert.equal(bindings.length,reviewed.size);
const helper=syntax.slice(syntax.indexOf('const reserved ='),syntax.indexOf('\nconst decimal ='));
assert.equal(sha(helper),'86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57');
const helperJS=helper.replace('export function isSqliteBareIdentifier(name: string): boolean','function isSqliteBareIdentifier(name)').replace('export function asciiUpper(text: string): string','function asciiUpper(text)');
const at=query.slice(query.indexOf('  const withLocations'),query.indexOf('  function spanBetween'));
const f1=names.slice(names.indexOf('export function quoteSqliteString'),names.indexOf('/** A bare date keyword'));
const f2=formatting.slice(formatting.indexOf('function formatColumnNames('),formatting.indexOf('\n}',formatting.indexOf('function formatColumnNames('))+2);
const f3=formatting.slice(formatting.indexOf('function formatReferences('),formatting.indexOf('\n}',formatting.indexOf('function formatReferences('))+2);
const fmtJS=f1.replace('export function quoteSqliteString(value: string): string','function quoteSqliteString(value)').replace('export function formatSqliteIdentifier({ name, quote }: SqliteIdentifier): string','function formatSqliteIdentifier({ name, quote })')+'\n'+f2.replace('function formatColumnNames(columns: SqliteIdentifier[]): string','function formatColumnNames(columns)')+'\n'+f3.replace('function formatReferences(references: SqliteForeignKeyClause): string','function formatReferences(references)');
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n{\n'+at+'\n}\n'+closure,{allowedStartRules:['DdlReferences']});
const format=new Function(helperJS+'\n'+fmtJS+'\nreturn formatReferences')();
const inputs=new Set(['REFERENCES parent','REFERENCES parent(id)','REFERENCES parent (a,b)','REFERENCES parent()','REFERENCES parent(id,)','REFERENCES parent(a) ON DELETE CASCADE','REFERENCES parent ON DELETE SET NULL ON UPDATE NO ACTION','REFERENCES parent MATCH simple MATCH full','REFERENCES parent DEFERRABLE INITIALLY DEFERRED','REFERENCES parent NOT DEFERRABLE INITIALLY IMMEDIATE','REFERENCES parent INITIALLY DEFERRED','REFERENCES parent DEFERRABLE ON DELETE CASCADE','REFERENCES parent ON DELETE CASCADE ON DELETE RESTRICT','REFERENCES parent MATCH simple ON UPDATE SET DEFAULT MATCH simple','REFERENCES parent;','REFERENCES parent ',' REFERENCES parent','REFERENCES main.parent','REFERENCES','REFERENCES parent ON UPDATE','REFERENCES parent ON DELETE SET','REFERENCES parent NOT NULL','REFERENCES parent NOT DEFERRABLE NOT DEFERRABLE']);
const nameset=['a','main','SELECT','REFERENCES','MATCH','DEFERRABLE','"SELECT"','"a""b"','[]','`a``b`',"'a''b'",'😀','\ud800','"\udc00"','a\ufeff','\ufeffa','"\0"','a$1',''];
const seps=[' ','/*x*/','--x\n','\ufeff',''];
for(const name of nameset)for(const sep of seps){
 inputs.add('REFERENCES'+sep+name);
 inputs.add('REFERENCES parent'+sep+'MATCH'+sep+name);
 inputs.add('REFERENCES parent'+sep+'('+name+')');
 inputs.add('REFERENCES parent'+sep+'(id'+sep+','+sep+name+')');
}
const actions=['CASCADE','RESTRICT','NO ACTION','SET NULL','SET DEFAULT','NO','SET','SETNULL','SET DEFAULTx','cascade'];
for(const event of ['DELETE','UPDATE','INSERT','delete'])for(const action of actions)for(const sep of seps)inputs.add('REFERENCES parent'+sep+'ON'+sep+event+sep+action.replaceAll(' ',sep));
const opts=['MATCH simple','MATCH "x"','ON DELETE CASCADE','ON UPDATE SET NULL','ON DELETE NO ACTION','ON UPDATE RESTRICT','ON DELETE SET DEFAULT','DEFERRABLE','NOT DEFERRABLE','INITIALLY IMMEDIATE','DEFERRABLE INITIALLY DEFERRED','NOT DEFERRABLE INITIALLY IMMEDIATE'];
for(const a of opts)for(const b of opts)for(const sep of [' ','/*x*/'])inputs.add('REFERENCES parent(id) '+a+sep+b);
for(const sep of seps)for(const initial of ['',' INITIALLY IMMEDIATE',' INITIALLY DEFERRED',' INITIALLY NONE'])for(const neg of ['','NOT'+sep])inputs.add('REFERENCES parent'+sep+neg+'DEFERRABLE'+initial);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function noLoc(ast){const {loc,...bare}=ast;return {...bare,clauses:bare.clauses.map(({loc,...c})=>c)}}
const records=[...inputs].map(input=>{let ast;try{ast=parser.parse(input,{locations:true})}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{input:units(input),status:'Mismatch'}}const formatted=format(ast);const reparsed=parser.parse(formatted);assert.deepEqual(reparsed,noLoc(ast));return{input:units(input),status:'Accepted',ast,formatted:units(formatted)}});
const arr=values=>'['+values.map(v=>v+'u16').join(',')+']';
const quotes={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
const signature=node=>{
 const result=[];
 const token=v=>{result.push(['Bare','Double','Backtick','Bracket','Single'].indexOf(quotes[v.quote]),v.name.length,...units(v.name))};
 token(node.table);
 if(node.columns){result.push(node.columns.length);node.columns.forEach(token)}else result.push(0);
 result.push(node.clauses.length);
 for(const option of node.clauses){if(option.type==='ForeignKeyMatch'){result.push(0);token(option.name)}else{result.push(1,['DELETE','UPDATE'].indexOf(option.event),['SET NULL','SET DEFAULT','NO ACTION','CASCADE','RESTRICT'].indexOf(option.action))}}
 if(node.deferral)result.push(node.deferral.deferrable?2:1,[undefined,'DEFERRED','IMMEDIATE'].indexOf(node.deferral.initially));else result.push(0);
 return result;
};
const groups=[];for(let i=0;i<records.length;i+=32)groups.push(records.slice(i,i+32));
let blood='// Exact pinned Peggy 5.1.1 and Wode formatter oracle; do not hand edit.\nnamespace wood.lang.sqlite.references\npriv enum Expected { Mismatch, Accepted{signature:Vec<u16>,formatted:Vec<u16>,option_locs:Vec<wood.lang.sqlite.lex.literal.Span>} }\npriv struct Case { input:Vec<u16>, expected:Expected }\n';
blood+='priv fn case_groups()->u64{'+groups.length+'u64}\npriv fn cases(group:u64)->Vec<Case>{match group{\n';
for(let i=0;i<groups.length;i++)blood+=' '+i+'u64=>group_'+i+'(),\n';
blood+=' _=>[],\n}}\n';
for(let i=0;i<groups.length;i++){blood+='priv fn group_'+i+'()->Vec<Case>{[\n';for(const c of groups[i]){const spans=c.ast?.clauses.map(({loc})=>'wood.lang.sqlite.lex.literal.Span{start:'+loc.start+'u64,end:'+loc.end+'u64}');blood+=' Case{input:'+arr(c.input)+',expected:'+(c.status==='Accepted'?'.Accepted{signature:'+arr(signature(c.ast))+',formatted:'+arr(c.formatted)+',option_locs:['+spans.join(',')+']}':'.Mismatch')+'},\n';}blood+=']}\n'}
const dir=dirname(fileURLToPath(import.meta.url));
const origin={revision,peggyVersion:peggy.VERSION,spans,closureSha256:sha(closure),helpers:{at:sha(at),identifier:sha(helper),formatter:sha(f1+f2+f3)},bindings};
for(const [name,out] of [['references.peggy',closure],['bindings.json',JSON.stringify({version:2,bindings},null,2)+'\n'],['origin.json',JSON.stringify(origin,null,2)+'\n'],['cases.json',JSON.stringify(records,null,2)+'\n'],['../../pkg/lang/sqlite/references/reference.blood',blood]]){if(mode==='--write')writeFileSync(resolve(dir,name),out);else assert.equal(readFileSync(resolve(dir,name),'utf8'),out)}
console.log(JSON.stringify({rules:spans.length,bindings:bindings.length,cases:records.length,accepted:records.filter(c=>c.status==='Accepted').length,mismatch:records.filter(c=>c.status==='Mismatch').length,closureSha256:sha(closure)}));
