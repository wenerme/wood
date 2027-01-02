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
const original=ruleMap.get('DdlAlterAction').rule;
assert.equal(original.expression.type,'choice');assert.equal(original.expression.alternatives.length,8);
const selected=[0,1,4,5,6,7];
const alternates=selected.map(i=>{const n=original.expression.alternatives[i];const start=n.location.start.offset,end=n.location.end.offset;return{index:i,start,end,source:ddl.slice(start,end)}});
const omitted=[2,3].map(i=>{const n=original.expression.alternatives[i];const start=n.location.start.offset,end=n.location.end.offset;return{index:i,start,end,source:ddl.slice(start,end)}});
assert(omitted.every(a=>a.source.startsWith('DDL_ADD _')));
const reduced='DdlAlterAction\n  = '+alternates.map(a=>a.source).join('\n  / ')+'\n';
const reducedRule=peggy.parser.parse(reduced,{reservedWords:peggy.RESERVED_WORDS}).rules[0];
const visited=new Set(),allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','rule_ref','simple_not','simple_and','any','semantic_and','group','optional']);
function walk(name){if(visited.has(name))return;visited.add(name);assert(ruleMap.has(name));visit((name==='DdlAlterAction'?reducedRule:ruleMap.get(name).rule).expression)}
function visit(n){assert(allowed.has(n.type),n.type);if(n.type==='rule_ref')walk(n.name);if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
walk('DdlAlterTable');walk('DdlDrop');
const spans=[...ruleMap.values()].filter(x=>visited.has(x.rule.name)).map(({path,text,rule:r})=>({path,name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:r.name==='DdlAlterAction'?reduced:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure='DdlSupported = DdlAlterTable / DdlDrop\n'+spans.map(x=>x.source).join('');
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
 [" return at({ type: 'AlterTable', table, action }); ",['action','hook_alter',['table','action']]],
 [" return at({ type: 'RenameTable', name }); ",['action','hook_rename_table',['name']]],
 [" return at({ type: 'RenameColumn', column, name }); ",['action','hook_rename_column',['column','name']]],
 [" return at({ type: 'DropConstraint', name }); ",['action','hook_drop_constraint',['name']]],
 [" return at({ type: 'DropColumn', column }); ",['action','hook_drop_column',['column']]],
 [" return at(omit({ type: 'SetNotNull', column, conflict })); ",['action','hook_set_not_null',['column','conflict']]],
 [" return at({ type: 'DropNotNull', column }); ",['action','hook_drop_not_null',['column']]],
 [" return at(omit({ type: 'Drop', object: object.toUpperCase(), ifExists, name })); ",['action','hook_drop',['object','ifExists','name']]],
 [" return true; ",['action','hook_true',[]]],
 [" return action.toUpperCase(); ",['action','hook_conflict',['action']]],
]);
const bindings=[];
function bind(n){if(n.type==='action'||n.type==='semantic_and'){const v=reviewed.get(n.code);assert(v,'unreviewed '+n.code);let [kind,function_name,labels]=v;const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');bindings.push({kind,start,end,expected_body:n.code,function_name,labels})}if(n.expression)bind(n.expression);for(const e of n.elements??[])bind(e);for(const e of n.alternatives??[])bind(e)}
local.rules.forEach(r=>bind(r.expression));assert.equal(bindings.length,reviewed.size);
const helper=syntax.slice(syntax.indexOf('const reserved ='),syntax.indexOf('\nconst decimal ='));
assert.equal(sha(helper),'86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57');
const helperJS=helper.replace('export function isSqliteBareIdentifier(name: string): boolean','function isSqliteBareIdentifier(name)').replace('export function asciiUpper(text: string): string','function asciiUpper(text)');
const at=query.slice(query.indexOf('  const withLocations'),query.indexOf('  function spanBetween'));
const f1=names.slice(names.indexOf('export function quoteSqliteString'),names.indexOf('/** A bare date keyword'));
const f2=names.slice(names.indexOf('export function formatSqliteName'),names.indexOf('export function formatSqliteTypeName'));
const f3=formatting.slice(formatting.indexOf("\t\tcase 'AlterTable':"),formatting.indexOf('\nfunction ifNotExists'));
const f4=formatting.slice(formatting.indexOf('function formatConflict('),formatting.indexOf('\n}',formatting.indexOf('function formatConflict('))+2);
const f5=formatting.slice(formatting.indexOf('function formatAlterAction('));
const fmtJS=f1.replace('export function quoteSqliteString(value: string): string','function quoteSqliteString(value)').replace('export function formatSqliteIdentifier({ name, quote }: SqliteIdentifier): string','function formatSqliteIdentifier({ name, quote })')+'\n'+f2.replace('export function formatSqliteName(name: SqliteName): string','function formatSqliteName(name)')+'\n'+f4.replace('function formatConflict(conflict?: SqliteDdlConflict): string','function formatConflict(conflict)')+'\n'+f5.replace('function formatAlterAction(action: SqliteAlterTableAction): string','function formatAlterAction(action)')+'\nfunction formatStatement(statement){switch(statement.type){\n'+f3;
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n{\n'+at+'\n}\n'+closure,{allowedStartRules:['DdlSupported']});
const format=new Function(helperJS+'\n'+fmtJS+'\nreturn formatStatement')();
const inputs=new Set(['DROP TABLE IF EXISTS main.t','DROP INDEX main.idx','DROP VIEW v','DROP TRIGGER t','DROP TABLE t;','DROP TABLE','DROP TABLE IF EXISTS','DROP TABLE IF EXISTSx','ALTER TABLE t RENAME TO x','ALTER TABLE t RENAME old TO new','ALTER TABLE t RENAME COLUMN old TO new','ALTER TABLE t DROP COLUMN c','ALTER TABLE t DROP CONSTRAINT c','ALTER TABLE t ALTER COLUMN c SET NOT NULL ON CONFLICT REPLACE','ALTER TABLE t ALTER c DROP NOT NULL','ALTER TABLE t ADD COLUMN c INT','ALTER TABLE t ADD CHECK(c > 0)','ALTER TABLE t ADD c INT','PRAGMA name','SELECT 1']);
const nameset=['a','main','SELECT','TO','CONSTRAINT','DROP','"SELECT"','"a""b"','[]','`a``b`',"'a''b'",'😀','\ud800','"\udc00"','a\ufeff','\ufeffa','"\0"','a$1',''];
for(const name of nameset)for(const sep of [' ','/*x*/','--x\n','\ufeff','']){
 for(const obj of ['TABLE','INDEX','VIEW','TRIGGER']){inputs.add('DROP'+sep+obj+sep+name);inputs.add('DROP '+obj+sep+'IF'+sep+'EXISTS'+sep+name)}
 for(const prefix of ['RENAME TO','RENAME x TO','RENAME COLUMN x TO','DROP CONSTRAINT','DROP COLUMN','DROP'])inputs.add('ALTER TABLE main.t '+prefix+sep+name);
}
for(const name of nameset){
 for(const suffix of ['RENAME TO x','RENAME x TO y','DROP COLUMN x','ALTER x DROP NOT NULL','ALTER x SET NOT NULL'])inputs.add('ALTER TABLE '+name+' '+suffix);
 for(const suffix of ['',' ON CONFLICT ABORT',' ON CONFLICT FAIL',' ON CONFLICT IGNORE',' ON CONFLICT REPLACE',' ON CONFLICT ROLLBACK',' ON CONFLICT bad'])inputs.add('ALTER TABLE t ALTER COLUMN '+name+' SET NOT NULL'+suffix);
}
for(const name of nameset){inputs.add('DROP TABLE a.'+name);inputs.add('ALTER TABLE a.'+name+' DROP COLUMN x')}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const records=[...inputs].map(input=>{let ast;try{ast=parser.parse(input,{locations:true})}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{input:units(input),status:'Mismatch'}}const formatted=format(ast);const reparsed=parser.parse(formatted);const {loc,...bare}=ast;if(bare.action){const {loc:ignored,...v}=bare.action;bare.action=v}assert.deepEqual(reparsed,bare);return{input:units(input),status:'Accepted',ast,formatted:units(formatted)}});
const arr=values=>'['+values.map(v=>v+'u16').join(',')+']';
const quotes={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
const signature=node=>{
 const result=[node.type==='Drop'?0:1];
 const token=v=>{result.push(['Bare','Double','Backtick','Bracket','Single'].indexOf(quotes[v.quote]),v.name.length,...units(v.name))};
 function path(parts){result.push(parts.length);parts.forEach(token)}
 if(node.type==='Drop'){result.push(['TABLE','INDEX','VIEW','TRIGGER'].indexOf(node.object),node.ifExists?1:0);path(node.name)}
 else{path(node.table);const a=node.action;result.push(['RenameTable','RenameColumn','DropConstraint','DropColumn','SetNotNull','DropNotNull'].indexOf(a.type));if(a.column)token(a.column);if(a.name)token(a.name);if(a.type==='SetNotNull')result.push([undefined,'ROLLBACK','ABORT','FAIL','IGNORE','REPLACE'].indexOf(a.conflict))}
 return result;
};
const groups=[];for(let i=0;i<records.length;i+=32)groups.push(records.slice(i,i+32));
let blood='// Exact pinned Peggy 5.1.1 and Wode formatter oracle; do not hand edit.\nnamespace wood.lang.sqlite.ddl\npriv enum Expected { Mismatch, Accepted{signature:Vec<u16>,formatted:Vec<u16>,action_loc:Option<wood.lang.sqlite.lex.literal.Span>} }\npriv struct Case { input:Vec<u16>, expected:Expected }\n';
blood+='priv fn case_groups()->u64{'+groups.length+'u64}\npriv fn cases(group:u64)->Vec<Case>{match group{\n';
for(let i=0;i<groups.length;i++)blood+=' '+i+'u64=>group_'+i+'(),\n';
blood+=' _=>[],\n}}\n';
for(let i=0;i<groups.length;i++){blood+='priv fn group_'+i+'()->Vec<Case>{[\n';for(const c of groups[i]){const loc=c.ast?.action?.loc;blood+=' Case{input:'+arr(c.input)+',expected:'+(c.status==='Accepted'?'.Accepted{signature:'+arr(signature(c.ast))+',formatted:'+arr(c.formatted)+',action_loc:'+(loc?'.Some(wood.lang.sqlite.lex.literal.Span{start:'+loc.start+'u64,end:'+loc.end+'u64})':'.None')+'}':'.Mismatch')+'},\n';}blood+=']}\n'}
const dir=dirname(fileURLToPath(import.meta.url));
const origin={revision,peggyVersion:peggy.VERSION,syntheticStart:'DdlSupported',reducedAlterAction:{selected:alternates,omitted},spans,closureSha256:sha(closure),helpers:{at:sha(at),identifier:sha(helper),formatter:sha(f1+f2+f3+f4+f5)},bindings};
for(const [name,out] of [['ddl.peggy',closure],['bindings.json',JSON.stringify({version:2,bindings},null,2)+'\n'],['origin.json',JSON.stringify(origin,null,2)+'\n'],['cases.json',JSON.stringify(records,null,2)+'\n'],['../../pkg/lang/sqlite/ddl/reference.blood',blood]]){if(mode==='--write')writeFileSync(resolve(dir,name),out);else assert.equal(readFileSync(resolve(dir,name),'utf8'),out)}
console.log(JSON.stringify({rules:spans.length+1,bindings:bindings.length,cases:records.length,accepted:records.filter(c=>c.status==='Accepted').length,mismatch:records.filter(c=>c.status==='Mismatch').length,closureSha256:sha(closure)}));
