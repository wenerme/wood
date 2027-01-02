// Exact Wode SQLite TypeName closure with existing Identifier/path starts, with an audited fixed helper from syntax.ts.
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
function source(path,expected){assert.equal(git('rev-parse',revision+':'+path),expected);const b=readFileSync(resolve(checkout,path));assert.equal(blob(b),expected);return b.toString('utf8')}
const path='packages/wener-miniquery/src/sqlite/grammar/tokens.peggy',expected='6bc3ed3290bbe45a143b567d7ec05102627aa5e1';
const text=source(path,expected),ast=peggy.parser.parse(text,{grammarSource:path,reservedWords:peggy.RESERVED_WORDS});
const syntaxPath='packages/wener-miniquery/src/sqlite/syntax.ts',syntaxBlob='52a96d1461c8cc85a239ceed449334cb68c3721b';
const syntax=source(syntaxPath,syntaxBlob);
const hs=syntax.indexOf('const reserved ='),he=syntax.indexOf('\nconst decimal =');assert(hs>=0&&he>hs);
const helper=syntax.slice(hs,he);
assert.equal(sha(helper),'86edb13c4afdbc95b6fe7d2f4755a4742ef7451f61d3f49536aeb419adc57c57');
// Only fixed, exact pure helper slice is run; remove TS annotations, no other code.
const helperJS=helper.replace('export function isSqliteBareIdentifier(name: string): boolean','function isSqliteBareIdentifier(name)').replace('export function asciiUpper(text: string): string','function asciiUpper(text)');
assert.equal(helperJS.includes('export'),false);
const keywordText=helper.match(/const reserved = new Set\(\s*`([^`]+)`\.split/)[1],keywords=keywordText.trim().split(/\s+/);assert.equal(new Set(keywords).size,keywords.length);assert.equal(Math.max(...keywords.map(k=>k.length)),13);
const map=new Map(ast.rules.map(r=>[r.name,r])),names=new Set();const allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','rule_ref','simple_not','simple_and','any','semantic_and','group','optional','one_or_more','repeated']);
const sites=[];
function walk(name){if(names.has(name))return;names.add(name);assert(map.has(name),name);visit(map.get(name).expression)}
function visit(n){assert(allowed.has(n.type),`unreviewed node ${n.type}`);if(n.type==='rule_ref')walk(n.name);if(n.type==='action'||n.type==='semantic_and')sites.push(n);if(n.expression)visit(n.expression);if(n.delimiter)visit(n.delimiter);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
const starts=['Identifier','ObjectIdentifier','QualifiedName','ColumnPath','TypeWord','TypeName'];for(const start of starts)walk(start);assert.deepEqual([...names].sort(),['Identifier','ObjectIdentifier','QualifiedName','ColumnPath','bare_name','ident_part','ident_start','string_value','_','white','line_comment','block_comment','TypeWord','TypeName','__','SignedNumber','number_token','hex_digits','digits','decimal_number'].sort());
const ruleSpans=ast.rules.filter(r=>names.has(r.name)).map(r=>({name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure=ruleSpans.map(s=>s.source).join('');const local=peggy.parser.parse(closure,{reservedWords:peggy.RESERVED_WORDS});
const reviewed=new Map([
 [' return { name }; ',['action','hook_identifier_bare',['name']]],
 [` return { name: content.replaceAll('""', '"'), quote: '"' }; `,['action','hook_identifier_double',['content']]],
 [" return { name: content.replaceAll('``', '`'), quote: '`' }; ",['action','hook_identifier_backtick',['content']]],
 [" return { name, quote: '[' }; ",['action','hook_identifier_bracket',['name']]],
 [' return name; ',['action','hook_identifier_name',['name']]],
 [' return isSqliteBareIdentifier(name); ',['positive_predicate','hook_identifier_allowed',['name']]],
 [" return { name, quote: \"'\" }; ",['action','hook_object_single',['name']]],
 [" return second ? [first, second] : [first]; ",['action','hook_qualified_name',['first','second']]],
 [" return [first, ...rest]; ",['action','hook_column_path',['first','rest']]],
 [" return [name]; ",['action','hook_column_single',['name']]],
 [" return body.replaceAll(\"''\", \"'\"); ",['action','hook_object_string',['body']]],
 [" return (sign ?? '') + n; ",['action','hook_type_signed_number',['sign','n']]],
 ["\n      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');\n      return value;\n    ",['action','hook_type_number_token',['value']]],
 ["\n  const typeName = omit({ names, size });\n  const source = text();\n  return formatSqliteTypeName(typeName) === source ? typeName : { ...typeName, source };\n",['action','hook_type_name',['names','size']]],
]);
const bindings=[];
function localVisit(n){if(n.type==='action'||n.type==='semantic_and'){
 const checked=reviewed.get(n.code);assert(checked,`unreviewed body ${n.code}`);const [kind,function_name,labels]=checked;
 const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');
 bindings.push({kind,start,end,expected_body:n.code,function_name,labels});
}if(n.expression)localVisit(n.expression);if(n.delimiter)localVisit(n.delimiter);for(const e of n.elements??[])localVisit(e);for(const e of n.alternatives??[])localVisit(e)}
for(const r of local.rules)localVisit(r.expression);assert.equal(bindings.length,14);assert.equal(new Set(bindings.map(b=>b.function_name)).size,14);
// Add exact pinned numeric helper and formatter/helper slices to the
// reference only. Source AST contracts never execute unrelated Wode code.
const nhs=syntax.indexOf('const decimal ='),nhe=syntax.indexOf('\nexport const sqlitePrecedence');const numberHelper=syntax.slice(nhs,nhe);
assert.equal(sha(numberHelper),'1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41');
const numberJS=numberHelper.replace('export function isSqliteNumber(token: string): boolean','function isSqliteNumber(token)');
const namesPath='packages/wener-miniquery/src/sqlite/names.ts',namesBlob='48be9abce429e7e9b9915919d9d17c99d1da57f4';const namesSource=source(namesPath,namesBlob);
const fs1=namesSource.indexOf('export function quoteSqliteString'),fe1=namesSource.indexOf('/** A bare date keyword');const fs2=namesSource.indexOf('export function formatSqliteTypeName');
const formatHelper=namesSource.slice(fs1,fe1)+namesSource.slice(fs2);
assert.equal(sha(formatHelper),'e6bd0d06790f39239cfda303858100c0a63264cb5583d9d5dcf77c4c2e9fac4b');
const formatJS=formatHelper.replace('export function quoteSqliteString(value: string): string','function quoteSqliteString(value)').replace('export function formatSqliteIdentifier({ name, quote }: SqliteIdentifier): string','function formatSqliteIdentifier({ name, quote })').replace('export function formatSqliteTypeName({ names, size, source }: SqliteTypeName): string','function formatSqliteTypeName({ names, size, source })').replace('value[0]!','value[0]').replace('function validateTypeSource(source: string, tokens: string[], words: number): void','function validateTypeSource(source, tokens, words)');
assert.equal(formatJS.includes('export'),false);
const queryPath='packages/wener-miniquery/src/sqlite/grammar/query.peggy',queryBlob='9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc';const query=source(queryPath,queryBlob);const os=query.indexOf('  function omit('),oe=query.indexOf('\n  function spanBetween(');const omitHelper=query.slice(os,oe);
assert.equal(omitHelper,'  function omit(node) {\n    return Object.fromEntries(Object.entries(node).filter(([, value]) => value !== null && value !== undefined));\n  }\n');
const parser=peggy.generate('{{\n'+helperJS+'\n'+numberJS+'\n'+formatJS+'\n'+omitHelper+'\n}}\n'+closure,{allowedStartRules:starts});
const inputs=new Set(['','INT','int','VARCHAR','VARCHAR(10)','VARCHAR ( 10 )','DOUBLE PRECISION','DOUBLE  PRECISION','DOUBLE/*x*/PRECISION','DOUBLE--x\nPRECISION','INT /*x*/','INT(1,2)','INT(1, 2)','INT(- 1,+ /*x*/ 2)','INT(0x10000000000000000)','INT(0x10000000000000000!)','INT(0x10000000000000000x)','INT(1,2,3)','INT()','INT(1,)','INT(,1)','INT(1','INT(1))','INT NOT NULL','INT DEFAULT','INT GENERATED ALWAYS AS','INT GENERATED/*x*/ALWAYS/*x*/AS','GENERATED','GENERATED ALWAYS','GENERATED ALWAYS AS','GENERATED ALWAYS ASx','AS','PRIMARY','SELECT','"SELECT"','[BLOB]','`a``b`',"'type''name'",'""','[]','``',"''",'INT(1.5)','INT(+.5)','INT(0x0000000000000000000)','INT(1_2)','INT(1e+2)','INT(1e)','INT(-)','INT(\ufeff1)','INT(\u00a01)','"a\ud800"',"'\udc00'",'a\ufeff','a.','INT\0']);
const words=['INT','VARCHAR','double','PRECISION','GENERATED','ALWAYS','AS','DEFAULT','CONSTRAINT','COLLATE','PRIMARY','REFERENCES','SELECT','"SELECT"','[a b]','`a``b`',"'a''b'",'😀','\ud800','""','[]'];
const seps=[' ','  ','\n','/*x*/','--x\n','\ufeff','\u00a0',''];
for(const a of words)for(const sep of seps){inputs.add(a+sep+'INT');inputs.add('INT'+sep+a);inputs.add('GENERATED'+sep+'ALWAYS'+sep+'AS')}
const sizes=['','1','1,2','1, 2','-1','+ 1','-/*x*/2','1_2.3E-4','0x00ff','0x10000000000000000','0x10000000000000000!','0x10000000000000000x','1,2,3','1,','1e','1__2','\ufeff1','1\u00a0','1\0'];
for(const a of ['INT','DOUBLE PRECISION','DOUBLE/*x*/PRECISION','"SELECT"',"'a''b'",'😀','\ud800'])for(const size of sizes)for(const sep of ['',' ','/*x*/'])inputs.add(a+sep+'('+size+')');
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const qnames={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
function token(value){assert.equal(typeof value.name,'string');assert(qnames[value.quote]);return{name:units(value.name),quote:qnames[value.quote]}}
function attempt(input,startRule){try{return{status:'Accepted',value:parser.parse(input,{startRule})}}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{status:e.message==='invalid SQLite numeric literal'?'InvalidLiteral':'Mismatch'}}}
const cases=[...inputs].map(input=>{const t=attempt(input,'TypeName'),w=attempt(input,'TypeWord');const expected={units:units(input),status:t.status,word:w.status==='Accepted'?token(w.value):null};if(t.status==='Accepted'){const v=t.value;expected.names=v.names.map(token);expected.size=v.size??null;expected.source=v.source===undefined?null:units(v.source);expected.canonical=units(parser.parse(input,{startRule:'TypeName'}).source??input);}return expected});
// Independent canonical formatting for each accepted TypeName, using exact
// pinned helper in a separate trusted reference module scoped to the review.
const canonical=(new Function(helperJS+'\n'+numberJS+'\n'+formatJS+'\nreturn value=>formatSqliteTypeName(value);'))();
for(let i=0;i<cases.length;i++){const c=cases[i];if(c.status==='Accepted'){const v=parser.parse([...inputs][i],{startRule:'TypeName'});c.canonical=units(canonical({names:v.names,size:v.size}));assert.equal(v.source===undefined,canonical({names:v.names,size:v.size})===[...inputs][i])}}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';const partsBlood=v=>'['+v.map(t=>'TypePart{quote:.'+t.quote+',name:'+arr(t.name)+'}').join(',')+']';
let blood='// Exact Peggy 5.1.1 TypeName/TypeWord oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex.identifier\n\npriv struct TypePart{quote:Quote,name:Vec<u16>}\npriv enum TypeExpected{Mismatch,InvalidLiteral,Accepted{names:Vec<TypePart>,size:Option<Vec<str>>,source:Option<Vec<u16>>,canonical:Vec<u16>}}\npriv struct TypeCase{input:Vec<u16>,expected:TypeExpected,word:Option<TypePart>}\n';
const groups=[];for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
blood+='priv fn type_case_groups()->u64{'+groups.length+'u64}\npriv fn type_cases(group:u64)->Vec<TypeCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>type_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn type_group_'+i+'()->Vec<TypeCase>{[\n'+g.map(c=>'    TypeCase{input:'+arr(c.units)+',expected:'+(c.status==='Accepted'?'.Accepted{names:'+partsBlood(c.names)+',size:'+(c.size===null?'.None':'.Some('+JSON.stringify(c.size)+')')+',source:'+(c.source===null?'.None':'.Some('+arr(c.source)+')')+',canonical:'+arr(c.canonical)+'}':'.'+c.status)+',word:'+(c.word===null?'.None':'.Some(TypePart{quote:.'+c.word.quote+',name:'+arr(c.word.name)+'})')+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url)),json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),helpers:{identifier:sha(helper),number:sha(numberHelper),formatter:sha(formatHelper),omit:sha(omitHelper)},cases},null,2)+'\n';
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,ruleSpans,closureSha256:sha(closure),helpers:[{path:syntaxPath,blob:syntaxBlob,start:hs,end:he,sha256:sha(helper)},{path:syntaxPath,blob:syntaxBlob,start:nhs,end:nhe,sha256:sha(numberHelper)},{path:namesPath,blob:namesBlob,spans:[[fs1,fe1],[fs2,namesSource.length]],sha256:sha(formatHelper)},{path:queryPath,blob:queryBlob,start:os,end:oe,sha256:sha(omitHelper)}],bindings};
for(const [file,out] of [[resolve(dir,'type_name.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/type_name_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out)}
console.log(JSON.stringify({rules:ruleSpans.length,bindings:bindings.length,cases:cases.length,checks:cases.length*2,accepted:cases.filter(c=>c.status==='Accepted').length,mismatch:cases.filter(c=>c.status==='Mismatch').length,invalid:cases.filter(c=>c.status==='InvalidLiteral').length,source:cases.filter(c=>c.source!==null&&c.status==='Accepted').length,words:cases.filter(c=>c.word).length,closureSha256:sha(closure),helperFormatterSha256:sha(formatHelper),helperOmitSha256:sha(omitHelper),jsonSha256:sha(json),bloodSha256:sha(blood)}));
