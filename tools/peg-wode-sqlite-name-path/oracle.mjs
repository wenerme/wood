// Exact Wode Identifier/ObjectIdentifier/QualifiedName/ColumnPath closure, with an audited fixed helper from syntax.ts.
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
const starts=['Identifier','ObjectIdentifier','QualifiedName','ColumnPath'];for(const start of starts)walk(start);assert.deepEqual([...names].sort(),['Identifier','ObjectIdentifier','QualifiedName','ColumnPath','bare_name','ident_part','ident_start','string_value','_','white','line_comment','block_comment'].sort());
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
]);
const bindings=[];
function localVisit(n){if(n.type==='action'||n.type==='semantic_and'){
 const checked=reviewed.get(n.code);assert(checked,`unreviewed body ${n.code}`);const [kind,function_name,labels]=checked;
 const start=Buffer.byteLength(closure.slice(0,n.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,n.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+n.code+'}');
 bindings.push({kind,start,end,expected_body:n.code,function_name,labels});
}if(n.expression)localVisit(n.expression);if(n.delimiter)localVisit(n.delimiter);for(const e of n.elements??[])localVisit(e);for(const e of n.alternatives??[])localVisit(e)}
for(const r of local.rules)localVisit(r.expression);assert.equal(bindings.length,11);assert.equal(new Set(bindings.map(b=>b.function_name)).size,11);
// The initializer is only the reviewed helper from pinned syntax.ts (type annotations removed).
// Grammar rules themselves are extracted verbatim; no other executable code is included.
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n'+closure,{allowedStartRules:starts});
const inputs=new Set(['','a','a.b','a.b.c','a.b.c.d','a.','.a','a..b','a . b','a . b . c','a. b.',' a.b','a.b ','a/*x*/.b','a/*x*/. /*y*/b','a--x\n.b','a.--x\nb','a. /*x','a.\ufeffb','a.\u00a0b','a.\0b',"'a'", "'a'.b", "a.'b'", "'a'.'b'.'c'", "'a''b'", "'a''b'.c",'"a.b"','[a.b]','`a.b`','[a]."b"','"a"."b"."c"','SELECT','SELECT.a','a.SELECT','"SELECT".a','a."SELECT"','CURRENT_DATE','CURRENT_DATE.a','a.CURRENT_DATE',"x'","x'aa'",'"".[]','[].``','"\ud800".[\udc00]','a.😀','😀.b','a.\ud800']);
const parts=['a','A0','$a','_','a$','SELECT','from','CURRENT_DATE','"SELECT"','`a``b`','[a.b]',"'a''b'",'""','[]','``',"''",'😀','\ud800','"\ud800"','\ufeffa','a\ufeff',"x'",'0a','a b'];
const sep=['.',' . ','/*x*/. -- y\n','\t.\r\n','.\ufeff','.\u00a0','..'];
for(const a of parts)for(const b of parts){inputs.add(a+'.'+b);}
for(const a of parts)for(const s of sep){inputs.add(a+s+'b');inputs.add('a'+s+a);inputs.add('a'+s+'b'+s+a)}
for(const a of parts){inputs.add(a);inputs.add(a+'.b.c');inputs.add('a.'+a+'.c');inputs.add('a.b.'+a);inputs.add(a+'.b.c.d')}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const qnames={undefined:'Bare','"':'Double','`':'Backtick','[':'Bracket',"'":'Single'};
function token(value){assert.equal(typeof value.name,'string');assert(qnames[value.quote]);return{name:units(value.name),quote:qnames[value.quote]}}
const cases=[...inputs].map(input=>{const expected=[];for(const startRule of ['ObjectIdentifier','QualifiedName','ColumnPath']){try{const value=parser.parse(input,{startRule});expected.push((startRule==='ObjectIdentifier'?[value]:value).map(token))}catch(e){if(!(e instanceof parser.SyntaxError))throw e;expected.push(null)}}return{units:units(input),expected}});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
let blood='// Exact Peggy 5.1.1 ObjectIdentifier/QualifiedName/ColumnPath oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex.identifier\n\npriv struct NamePart{quote:Quote,name:Vec<u16>}\npriv struct NamePathCase{input:Vec<u16>,expected:Vec<Option<Vec<NamePart>>>}\n';
const groups=[];for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
blood+='priv fn name_path_case_groups()->u64{'+groups.length+'u64}\npriv fn name_path_cases(group:u64)->Vec<NamePathCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>name_path_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn name_path_group_'+i+'()->Vec<NamePathCase>{[\n'+g.map(c=>'    NamePathCase{input:'+arr(c.units)+',expected:['+c.expected.map(e=>e===null?'.None':'.Some(['+e.map(t=>'NamePart{quote:.'+t.quote+',name:'+arr(t.name)+'}').join(',')+'])').join(',')+']},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url)),json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),helperSha256:sha(helper),cases},null,2)+'\n';
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,ruleSpans,closureSha256:sha(closure),helper:{path:syntaxPath,blob:syntaxBlob,start:hs,end:he,unit:'utf16',sha256:sha(helper)},bindings};
for(const [file,out] of [[resolve(dir,'name_path.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/name_path_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out)}
console.log(JSON.stringify({rules:ruleSpans.length,bindings:bindings.length,cases:cases.length,checks:cases.length*3,accepted:[0,1,2].map(i=>cases.filter(c=>c.expected[i]!==null).length),closureSha256:sha(closure),helperSha256:sha(helper),jsonSha256:sha(json),bloodSha256:sha(blood)}));
