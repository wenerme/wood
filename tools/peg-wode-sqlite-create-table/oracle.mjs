import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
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
function reduce(name,choice,selected){
 const original=ruleMap.get(name).rule,source=ddl.slice(original.location.start.offset,original.location.end.offset),base=original.location.start.offset;
 const entries=choice.alternatives.map((n,index)=>({index,start:n.location.start.offset,end:n.location.end.offset,source:ddl.slice(n.location.start.offset,n.location.end.offset)}));
 const retained=entries.filter(e=>selected.includes(e.index)),omitted=entries.filter(e=>!selected.includes(e.index));
 const reduced=source.slice(0,choice.location.start.offset-base)+retained.map(e=>e.source).join('\n    / ')+source.slice(choice.location.end.offset-base);
 return {name,source:reduced,retained,omitted,rule:peggy.parser.parse(reduced,{reservedWords:peggy.RESERVED_WORDS}).rules[0]};
}
const constraint=ruleMap.get('DdlColumnConstraint').rule;
const constraintChoice=constraint.expression.expression.elements[1].expression;
assert.equal(constraintChoice.alternatives.length,8);
const defaultChoice=ruleMap.get('DdlDefault').rule.expression;assert.equal(defaultChoice.alternatives.length,5);
const tableConstraintChoice=ruleMap.get('DdlTableConstraint').rule.expression;
assert.equal(tableConstraintChoice.alternatives.length,2);
const create=ruleMap.get('DdlCreateTable').rule;
const bodyChoice=create.expression.expression.elements.find(e=>e.label==='body').expression;
assert.equal(bodyChoice.alternatives.length,2);
const reducedRules=[reduce('DdlCreateTable',bodyChoice,[1]),reduce('DdlTableConstraint',tableConstraintChoice,[1]),reduce('DdlColumnConstraint',constraintChoice,[0,1,2,4,5,6]),reduce('DdlDefault',defaultChoice,[1,2,3,4])];
const reducedMap=new Map(reducedRules.map(r=>[r.name,r]));
const visited=new Set(),allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','rule_ref','simple_not','simple_and','any','semantic_and','group','optional','repeated']);
function walk(name){if(visited.has(name))return;visited.add(name);assert(ruleMap.has(name));visit((reducedMap.get(name)?.rule??ruleMap.get(name).rule).expression)}
function visit(n){assert(allowed.has(n.type),n.type);if(n.type==='rule_ref')walk(n.name);if(n.expression)visit(n.expression);if(n.delimiter)visit(n.delimiter);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
walk('DdlCreateTable');
const spans=[...ruleMap.values()].filter(x=>visited.has(x.rule.name)).map(({path,text,rule:r})=>({path,name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:reducedMap.get(r.name)?.source??text.slice(r.location.start.offset,r.location.end.offset)}));
const originalClosure=spans.map(x=>x.source).join('');
const from="notNull:(DDL_NOT _ DDL_NULL { return true; } / DDL_NULL { return false; })";
const to="notNull:DdlColumnNullabilityFlag";
const helperRule="DdlColumnNullabilityFlag = DDL_NOT _ DDL_NULL { return true; } / DDL_NULL { return false; }\n";
assert.equal(originalClosure.split(from).length,2);
const keyFrom="term:('(' _ @DdlKeyTerm _ ')' /";
const keyTo="term:(DdlParenthesizedKeyTerm /";
const keyHelper="DdlParenthesizedKeyTerm = '(' _ @DdlKeyTerm _ ')'\n";
assert.equal(originalClosure.split(keyFrom).length,2);
const preKeyClosure=originalClosure.replace(from,to)+helperRule;
const closure=originalClosure.replace(from,to).replace(keyFrom,keyTo)+helperRule+keyHelper;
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
 [" return at({ type: 'ForeignKeyMatch', name }); ",['action','hook_raw',['name']]],
 [" return at({ type: 'ForeignKeyOn', event: event.toUpperCase(), action }); ",['action','hook_raw',['event','action']]],
 [" return 'SET NULL'; ",['action','hook_raw',[]]],
 [" return 'SET DEFAULT'; ",['action','hook_raw',[]]],
 [" return 'NO ACTION'; ",['action','hook_raw',[]]],
 [" return action.toUpperCase(); ",['action','hook_keyword',['action']]],
 [" return omit({ deferrable: negated === null, initially }); ",['action','hook_raw',['negated','initially']]],
 [" return state.toUpperCase(); ",['action','hook_keyword',['state']]],
 [" return at(omit({ type: 'ForeignKeyClause', table, columns, clauses, deferral })); ",['action','hook_span',['table','columns','clauses','deferral']]],
 [" return direction.toUpperCase(); ",['action','hook_keyword',['direction']]],
 [" return true; ",['action','hook_true',[]]],
 [" return false; ",['action','hook_false',[]]],
 [" return { type: 'ColumnPrimaryKey', direction, conflict, autoIncrement }; ",['action','hook_primary',['direction','conflict','autoIncrement']]],
 [" return { type: 'ColumnNullability', notNull, conflict }; ",['action','hook_nullability',['notNull','conflict']]],
 [" return { type: 'ColumnUnique', conflict }; ",['action','hook_unique',['conflict']]],
 [" return { type: 'ColumnDefault', value }; ",['action','hook_default',['value']]],
 [" return { type: 'ColumnCollate', collation }; ",['action','hook_collate',['collation']]],
 [" return { type: 'ColumnReferences', references }; ",['action','hook_references',['references']]],
 [" return at(omit({ ...constraint, name })); ",['action','hook_constraint',['name','constraint']]],
 [" return at(omit({ type: 'ColumnDefinition', name, dataType, constraints })); ",['action','hook_column',['name','dataType','constraints']]],
 [" return { kind: 'literal', expr }; ",['action','hook_default_literal',['expr']]],
 [" return { kind: 'number', value }; ",['action','hook_default_number',['value']]],
 [" return { kind: 'keyword', value: value.toUpperCase() }; ",['action','hook_default_keyword',['value']]],
 [" return { kind: 'name', name }; ",['action','hook_default_name',['name']]],
 [" return at({ type: 'Literal', kind: 'string', value }); ",['action','hook_span',['value']]],
 [" return at({ type: 'Literal', kind: 'blob', value }); ",['action','hook_span',['value']]],
 [" return (sign ?? '') + n; ",['action','hook_signed',['sign','n']]],
 ["\n      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');\n      return value;\n    ",['action','hook_number',['value']]],
 ["\n  const typeName = omit({ names, size });\n  const source = text();\n  return formatSqliteTypeName(typeName) === source ? typeName : { ...typeName, source };\n",['action','hook_raw',['names','size']]],
 [" return at(omit({ type: 'CreateTable', temporary, ifNotExists, name, ...body })); ",['action','hook_create',['temporary','ifNotExists','name','body']]],
 [" return { columns, constraints: constraints ?? [], options }; ",['action','hook_body',['columns','constraints','options']]],
 [" return 'WITHOUT ROWID'; ",['action','hook_without',[]]],
 [" return 'STRICT'; ",['action','hook_strict',[]]],
 [" return { type: 'TablePrimaryKey', columns, conflict, autoIncrement }; ",['action','hook_table_primary',['columns','autoIncrement','conflict']]],
 [" return { type: 'TableUnique', columns, conflict }; ",['action','hook_table_unique',['columns','conflict']]],
 [" return { type: 'TableForeignKey', columns, references }; ",['action','hook_table_foreign',['columns','references']]],
 [" return at(omit({ type: 'TableKeyColumn', ...term, direction })); ",['action','hook_key_column',['term','direction']]],
 ["\n      if (term.collation && collation) error('multiple collations on a table-key column are not supported');\n      return { ...term, ...(collation && { collation }) };\n    ",['action','hook_key_term',['term','collation']]],
 [" return second ? [first, second] : [first]; ",['action','hook_qualified',['first','second']]],
]);
function makeBindings(closure){
const bindings=[];
function bind(n){if(n.type==='action'||n.type==='semantic_and'){const v=reviewed.get(n.code);assert(v,'unreviewed '+n.code);let [kind,function_name,labels]=v;const withinConstraint=(n.codeLocation.start.offset>closure.indexOf('\nDdlColumnConstraint\n')&&n.codeLocation.start.offset<closure.indexOf('\nDdlDefault\n'))||(n.codeLocation.start.offset>closure.indexOf('\nDdlTableConstraint\n')&&n.codeLocation.start.offset<closure.indexOf('\nDdlKeyColumn\n'));if(withinConstraint&&function_name!=='hook_constraint'){labels=['name',...labels];if(function_name==='hook_true'||function_name==='hook_false')function_name+='_nested'}const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');bindings.push({kind,start,end,expected_body:n.code,function_name,labels})}if(n.expression)bind(n.expression);if(n.delimiter)bind(n.delimiter);for(const e of n.elements??[])bind(e);for(const e of n.alternatives??[])bind(e)}
peggy.parser.parse(closure,{reservedWords:peggy.RESERVED_WORDS}).rules.forEach(r=>bind(r.expression));assert(bindings.length>=reviewed.size);return bindings;
}
const bindings=makeBindings(closure),preKeyBindings=makeBindings(preKeyClosure);
const helper=syntax.slice(syntax.indexOf('const reserved ='),syntax.indexOf('\nconst decimal ='));
assert.equal(sha(helper),'86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57');
const helperJS=helper.replace('export function isSqliteBareIdentifier(name: string): boolean','function isSqliteBareIdentifier(name)').replace('export function asciiUpper(text: string): string','function asciiUpper(text)');
const numberHelper=syntax.slice(syntax.indexOf('const decimal ='),syntax.indexOf('\nexport const sqlitePrecedence'));
assert.equal(sha(numberHelper),'1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41');
const numberJS=numberHelper.replace('export function isSqliteNumber(token: string): boolean','function isSqliteNumber(token)');
const at=query.slice(query.indexOf('  const withLocations'),query.indexOf('  function spanBetween'));
const f1=names.slice(names.indexOf('export function quoteSqliteString'),names.indexOf('/** A bare date keyword'));
const f2=names.slice(names.indexOf('export function formatSqliteTypeName'));
const formatHelper=f1+f2;assert.equal(sha(formatHelper),'e6bd0d06790f39239cfda303858100c0a63264cb5583d9d5dcf77c4c2e9fac4b');
const formatJS=formatHelper.replace('export function quoteSqliteString(value: string): string','function quoteSqliteString(value)').replace('export function formatSqliteIdentifier({ name, quote }: SqliteIdentifier): string','function formatSqliteIdentifier({ name, quote })').replace('export function formatSqliteTypeName({ names, size, source }: SqliteTypeName): string','function formatSqliteTypeName({ names, size, source })').replace('value[0]!','value[0]').replace('function validateTypeSource(source: string, tokens: string[], words: number): void','function validateTypeSource(source, tokens, words)');
const initializer='{{\n'+helperJS+'\n'+numberJS+'\n'+formatJS+'\n}}\n{\n'+at+'\n}\n';
const parser=peggy.generate(initializer+originalClosure,{allowedStartRules:['DdlCreateTable']});
const factored=peggy.generate(initializer+closure,{allowedStartRules:['DdlCreateTable']});
source('parser.js','ccec30514e9b85c039e732aa13f409750a4a75ab');
source('formatQuery.ts','3e5d730502109dd3040faa7facb82ef18694101e');
const {parse:fullParse}=await import(pathToFileURL(resolve(checkout,base+'parser.js')).href);
const {formatSqliteDdl}=await import(pathToFileURL(resolve(checkout,base+'ddl/format.ts')).href);
function locMap(value,remove=false){
 if(Array.isArray(value))return value.map(v=>locMap(v,remove));
 if(value&&typeof value==='object'){const out={};for(const [key,v] of Object.entries(value)){if(key==='loc'){if(!remove)out[key]=v}else out[key]=locMap(v,remove)}return out;}
 return value;
}
const inputs=new Set(['CREATE TABLE t(id INT)','CREATE TEMP TABLE IF NOT EXISTS main.t(id INT PRIMARY KEY, value TEXT NOT NULL)','CREATE TEMPORARY TABLE t(id INT) WITHOUT ROWID, STRICT','CREATE TABLE t(a INT, b TEXT DEFAULT NULL, PRIMARY KEY(a DESC), UNIQUE(b COLLATE nocase), FOREIGN KEY(a) REFERENCES p(id) ON DELETE CASCADE)','CREATE TABLE t(a INT,CONSTRAINT k PRIMARY KEY(((a)) COLLATE nocase DESC) ON CONFLICT FAIL)','CREATE TABLE t(a INT, UNIQUE((a COLLATE nocase) COLLATE x))','CREATE TABLE t(a INT, UNIQUE(CURRENT_DATE))','CREATE TABLE t(a INT, UNIQUE("CURRENT_DATE"))','CREATE TABLE t(a INT, PRIMARY KEY(a AUTOINCREMENT))','CREATE TABLE t(a INT, FOREIGN KEY(a,b) REFERENCES p(x,y))','CREATE TABLE t()','CREATE TABLE t AS SELECT 1','CREATE TABLE t(a INT CHECK(a>0))','CREATE TABLE t(a INT, CHECK(a>0))','CREATE TABLE t(a INT GENERATED ALWAYS AS (1))','CREATE TABLE t(a INT DEFAULT (1))','CREATE TABLE t(a INT);','CREATE TABLE t(a INT) ','CREATE TABLE t(a INT, )','CREATE TABLE t(a INT DEFAULT 0x10000000000000000)','CREATE TABLE t(a INT(0x10000000000000000))']);
const nameset=['t','main.t','SELECT','"SELECT"','"a""b"','[]','`a``b`',"'a''b'",'😀','\ud800','"\udc00"','a\ufeff','\ufeffa','"\0"','a$1',''];
for(const name of nameset)for(const prefix of ['CREATE TABLE ','CREATE TEMP TABLE ','CREATE TEMPORARY TABLE IF NOT EXISTS '])for(const suffix of ['(id INT)',' (id INT PRIMARY KEY) STRICT','(id INT) WITHOUT ROWID, STRICT'])inputs.add(prefix+name+suffix);
const columns=['a INT','a DOUBLE/*x*/PRECISION(- 1,+2)','a INT PRIMARY KEY DESC ON CONFLICT FAIL AUTOINCREMENT','a TEXT NOT NULL','a DEFAULT NULL','a DEFAULT TRUE','a DEFAULT CURRENT_DATE','a DEFAULT -/*x*/2','a DEFAULT +0xA',"a DEFAULT x'ab'","a DEFAULT 'a''b'",'a DEFAULT "TRUE"','a REFERENCES p(id) ON DELETE CASCADE','"a" INT CONSTRAINT x UNIQUE','a CHECK(a>0)','a DEFAULT (1)','a AS (1)','a INT(0x10000000000000000)'];
const constraints=['PRIMARY KEY(a)','PRIMARY KEY((a) DESC) ON CONFLICT REPLACE','PRIMARY KEY(a COLLATE nocase,b DESC)','PRIMARY KEY(a AUTOINCREMENT)','UNIQUE(a)','UNIQUE((a COLLATE nocase) COLLATE x)','UNIQUE(a COLLATE nocase,b)','UNIQUE(CURRENT_DATE)','UNIQUE("CURRENT_DATE")','CONSTRAINT fk FOREIGN KEY(a) REFERENCES p(id) ON UPDATE SET NULL','FOREIGN KEY(a,b) REFERENCES p(x,y) NOT DEFERRABLE INITIALLY IMMEDIATE','CHECK(a>0)','CONSTRAINT u UNIQUE(a)'];
for(const column of columns)for(const constraint of constraints)for(const sep of [', ', ',/*x*/'])inputs.add('CREATE TABLE t('+column+', b TEXT'+sep+constraint+')');
for(const a of constraints)for(const b of constraints.slice(0,7))inputs.add('CREATE TABLE IF NOT EXISTS t(a INT,b TEXT,'+a+', '+b+')');
for(const options of ['',' STRICT',' WITHOUT ROWID',' STRICT, WITHOUT ROWID',' WITHOUT ROWID, STRICT',' STRICT, STRICT',' WITHOUT ROWID, WITHOUT ROWID',' STRICT WITHOUT ROWID',' STRICT,',' STRICT, bogus'])for(const column of columns.slice(0,10))inputs.add('CREATE TABLE t('+column+', b TEXT)'+options);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
let fullOutside=0,fullRejected=0;
const errors={"invalid SQLite numeric literal":"InvalidLiteral","multiple collations on a table-key column are not supported":"MultipleCollations"};
const records=[...inputs].map(input=>{
 let ast;
 try{ast=parser.parse(input,{locations:true})}
 catch(e){
  if(!(e instanceof parser.SyntaxError))throw e;
  assert.throws(()=>factored.parse(input,{locations:true}),other=>other instanceof factored.SyntaxError&&((errors[e.message]??'Mismatch')===(errors[other.message]??'Mismatch')));
  try{fullParse(input,{locations:true});fullOutside++}
  catch(err){if(!(err instanceof SyntaxError))throw err;fullRejected++}
  return{input:units(input),status:errors[e.message]??'Mismatch'}
 }
 assert.deepEqual(factored.parse(input,{locations:true}),ast);
 const full=fullParse(input,{locations:true});assert.deepEqual(full,[ast],input);
 const formatted=formatSqliteDdl(full[0]);const reparsed=parser.parse(formatted);assert.deepEqual(reparsed,locMap(ast,true),input);
 return{input:units(input),status:'Accepted',ast,formatted:units(formatted)};
});
const arr=values=>'['+values.map(v=>v+'u16').join(',')+']';
const quotes={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
function columnSignature(node){
 const result=[],locs=[];
 const loc=v=>{assert(v.loc);locs.push(v.loc)};
 const str=v=>{const u=units(v);result.push(u.length,...u)};
 const token=v=>{result.push(['Bare','Double','Backtick','Bracket','Single'].indexOf(quotes[v.quote]));str(v.name)};
 const optionalToken=v=>{result.push(v?1:0);if(v)token(v)};
 const conflict=v=>result.push([undefined,'ROLLBACK','ABORT','FAIL','IGNORE','REPLACE'].indexOf(v));
 const ref=r=>{loc(r);token(r.table);result.push(r.columns?.length??0);r.columns?.forEach(token);result.push(r.clauses.length);for(const option of r.clauses){loc(option);if(option.type==='ForeignKeyMatch'){result.push(0);token(option.name)}else result.push(1,['DELETE','UPDATE'].indexOf(option.event),['SET NULL','SET DEFAULT','NO ACTION','CASCADE','RESTRICT'].indexOf(option.action));}if(r.deferral)result.push(r.deferral.deferrable?2:1,[undefined,'DEFERRED','IMMEDIATE'].indexOf(r.deferral.initially));else result.push(0)};
 loc(node);token(node.name);result.push(node.dataType?1:0);
 if(node.dataType){const t=node.dataType;result.push(t.names.length);t.names.forEach(token);result.push(t.size?.length??0);t.size?.forEach(str);result.push(t.source===undefined?0:1);if(t.source!==undefined)str(t.source)}
 result.push(node.constraints.length);
 for(const c of node.constraints){loc(c);optionalToken(c.name);const tag=['ColumnPrimaryKey','ColumnNullability','ColumnUnique','ColumnDefault','ColumnCollate','ColumnReferences'].indexOf(c.type);assert(tag>=0);result.push(tag);
 if(tag===0){result.push([undefined,'ASC','DESC'].indexOf(c.direction));conflict(c.conflict);result.push(c.autoIncrement?1:0)}
 else if(tag===1){result.push(c.notNull?1:0);conflict(c.conflict)}
 else if(tag===2)conflict(c.conflict);
 else if(tag===3){const v=c.value;const kind=['literal','number','keyword','name'].indexOf(v.kind);assert(kind>=0);result.push(kind);if(kind===0){loc(v.expr);result.push(v.expr.kind==='string'?0:1);str(v.expr.value)}else if(kind===3)token(v.name);else str(v.value);}
 else if(tag===4)token(c.collation);
 else ref(c.references);
 }
 return{result,locs};
}
function signature(node){
 const result=[],locs=[];
 const loc=v=>{assert(v.loc);locs.push(v.loc)};
 const str=v=>{const u=units(v);result.push(u.length,...u)};
 const token=v=>{result.push(['Bare','Double','Backtick','Bracket','Single'].indexOf(quotes[v.quote]));str(v.name)};
 const optToken=v=>{result.push(v?1:0);if(v)token(v)};
 const conflict=v=>result.push([undefined,'ROLLBACK','ABORT','FAIL','IGNORE','REPLACE'].indexOf(v));
 const ref=r=>{loc(r);token(r.table);result.push(r.columns?.length??0);r.columns?.forEach(token);result.push(r.clauses.length);for(const o of r.clauses){loc(o);if(o.type==='ForeignKeyMatch'){result.push(0);token(o.name)}else result.push(1,['DELETE','UPDATE'].indexOf(o.event),['SET NULL','SET DEFAULT','NO ACTION','CASCADE','RESTRICT'].indexOf(o.action));}if(r.deferral)result.push(r.deferral.deferrable?2:1,[undefined,'DEFERRED','IMMEDIATE'].indexOf(r.deferral.initially));else result.push(0)};
 loc(node);result.push(node.temporary?1:0,node.ifNotExists?1:0,node.name.length);node.name.forEach(token);
 result.push(node.columns.length);
 for(const c of node.columns){const sig=columnSignature(c);result.push(sig.result.length,...sig.result);locs.push(...sig.locs)}
 result.push(node.constraints.length);
 for(const c of node.constraints){
  loc(c);optToken(c.name);const tag=['TablePrimaryKey','TableUnique','TableForeignKey'].indexOf(c.type);assert(tag>=0);result.push(tag,c.columns.length);
  if(tag===2){c.columns.forEach(token);ref(c.references)}
  else{for(const k of c.columns){loc(k);token(k.name);optToken(k.collation);result.push([undefined,'ASC','DESC'].indexOf(k.direction))}conflict(c.conflict);if(tag===0)result.push(c.autoIncrement?1:0)}
 }
 result.push(node.options?.length??0);for(const v of node.options??[])result.push(['WITHOUT ROWID','STRICT'].indexOf(v));
 return{result,locs};
}
const groups=[];for(let i=0;i<records.length;i+=24)groups.push(records.slice(i,i+24));
let blood='// Exact pinned Peggy and actual full Wode CREATE TABLE oracle. Do not hand edit.\nnamespace wood.lang.sqlite.create_table\npriv enum Expected { Mismatch, InvalidLiteral, MultipleCollations, Accepted{signature:Vec<u16>,formatted:Vec<u16>,locs:Vec<wood.lang.sqlite.lex.literal.Span>} }\npriv struct Case { input:Vec<u16>, expected:Expected }\n';
blood+='priv fn case_groups()->u64{'+groups.length+'u64}\npriv fn cases(group:u64)->Vec<Case>{match group{\n';
for(let i=0;i<groups.length;i++)blood+=' '+i+'u64=>group_'+i+'(),\n';
blood+=' _=>[],\n}}\n';
for(let i=0;i<groups.length;i++){blood+='priv fn group_'+i+'()->Vec<Case>{[\n';for(const c of groups[i]){const sig=c.ast?signature(c.ast):null;const spans=sig?.locs.map(loc=>'wood.lang.sqlite.lex.literal.Span{start:'+loc.start+'u64,end:'+loc.end+'u64}');blood+=' Case{input:'+arr(c.input)+',expected:'+(sig?'.Accepted{signature:'+arr(sig.result)+',formatted:'+arr(c.formatted)+',locs:['+spans.join(',')+']}':'.'+c.status)+'},\n';}blood+=']}\n'}
const dir=dirname(fileURLToPath(import.meta.url));
const origin={revision,peggyVersion:peggy.VERSION,factoring:{from,to,helperRule,keyFrom,keyTo,keyHelper,originalClosureSha256:sha(originalClosure),reason:'same exact boolean-only factoring as independently verified column parser'},reducedRules:reducedRules.map(({rule,...r})=>r),spans,closureSha256:sha(closure),helpers:{at:sha(at),identifier:sha(helper),number:sha(numberHelper),formatter:sha(formatHelper)},bindings};
for(const [name,out] of [['create_table.peggy',closure],['pre-key-factor.peggy',preKeyClosure],['pre-key-factor-bindings.json',JSON.stringify({version:2,bindings:preKeyBindings},null,2)+'\n'],['bindings.json',JSON.stringify({version:2,bindings},null,2)+'\n'],['origin.json',JSON.stringify(origin,null,2)+'\n'],['cases.json',JSON.stringify(records,null,2)+'\n'],['../../pkg/lang/sqlite/create_table/reference.blood',blood]]){if(mode==='--write')writeFileSync(resolve(dir,name),out);else assert.equal(readFileSync(resolve(dir,name),'utf8'),out)}
console.log(JSON.stringify({rules:spans.length+2,bindings:bindings.length,cases:records.length,accepted:records.filter(c=>c.status==='Accepted').length,mismatch:records.filter(c=>c.status==='Mismatch').length,invalid:records.filter(c=>c.status==='InvalidLiteral').length,multipleCollations:records.filter(c=>c.status==='MultipleCollations').length,fullOutside,fullRejected,closureSha256:sha(closure)}));
