// Exact Wode PostgreSQL semantic name-rule oracle. Only four audited fixed
// keyword sets and thirteen fixed action/predicate sites are evaluated.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check']=process.argv.slice(2);
assert(checkout&&peggyRoot&&['--check','--write'].includes(mode));
const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>createHash('sha256').update(x).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d',path='packages/wener-miniquery/src/postgres/grammar/tokens.peggy',expected='cb292113a3fb94991001fd63cabdfeae28ee1fcb';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);assert.equal(git('rev-parse',revision+':'+path),expected);
const bytes=readFileSync(resolve(checkout,path));assert.equal(blob(bytes),expected);const text=bytes.toString('utf8');
const selected=['ident_start','ident_tag_part','ident_part','bare_identifier','quoted_identifier','identifier','label','target_alias','relation_name','column_name','function_name','AS','_','line_comment','block_comment'];
const starts=['identifier','target_alias','relation_name','column_name','function_name'];
const upstream=peggy.parser.parse(text),rules=upstream.rules.filter(r=>selected.includes(r.name)).map(r=>{const start=r.location.start.offset,end=r.location.end.offset,source=text.slice(start,end);return {name:r.name,start,end,unit:'utf16',source,sha256:sha(source)};});assert.deepEqual(rules.map(r=>r.name),selected);
const closure=rules.map(r=>r.source).join('\n'),ast=peggy.parser.parse(closure);assert.equal(ast.rules.length,selected.length);assert.equal(ast.imports.length,0);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);
// Pin exact fixed declarations and restrict their initializer syntax to
// whitespace-separated ASCII keyword strings; no general source evaluation.
const constNames=['reserved','typeFunctionKeywords','columnKeywords','explicitAliasOnly'];
const constants=constNames.map(name=>{const matches=[...text.matchAll(new RegExp('  const '+name+' = new Set\\(`([a-z_\\s]+)`\\.split\\(/\\\\s\\+/\\)\\);','g'))];assert.equal(matches.length,1);const m=matches[0];assert.ok(upstream.topLevelInitializer.code.includes(m[0]));return {name,source:m[0],start:m.index,end:m.index+m[0].length,sha256:sha(m[0]),words:m[1].split(/\s+/)};});
const initializer='{{\n'+constants.map(c=>c.source).join('\n')+'\n}}\n';
const actions=[
 ['bare_identifier',' return raw.replace(/[A-Z]/g, (c) => c.toLowerCase()); ','hook_pg_bare',['raw']],
 ['quoted_identifier',' return \'"\'; ','hook_pg_double_quote',[]],
 ['quoted_identifier',' return value.join(""); ','hook_pg_quoted',['value']],
 ['identifier',' return n; ','hook_return_n',['n']],
 ['target_alias',' return n; ','hook_return_n',['n']],
 ['relation_name',' return [first, ...rest]; ','hook_parts',['first','rest']],
 ['column_name',' return [first, ...rest]; ','hook_parts',['first','rest']],
 ['function_name',' return [first, ...rest]; ','hook_parts',['first','rest']],
 ['function_name',' return v; ','hook_return_v',['v']],
 ['function_name',' return [n]; ','hook_single',['n']],
];
const predicates=[
 ['identifier',' return !reserved.has(n) && !typeFunctionKeywords.has(n); ','hook_identifier','n'],
 ['target_alias',' return !explicitAliasOnly.has(n); ','hook_alias','n'],
 ['function_name',' return !reserved.has(v) && !columnKeywords.has(v); ','hook_function','v'],
];
const allowed=new Set(['action','semantic_and','choice','sequence','labeled','text','group','rule_ref','one_or_more','zero_or_more','repeated','class','literal','simple_not']);const bindings=[],seen=new Set();
function inspect(node,rule){assert.ok(allowed.has(node.type),node.type);if(node.type==='rule_ref')assert.ok(selected.includes(node.name));if(node.type==='repeated'){assert.equal(node.min.type,'constant');assert.equal(node.max.type,'constant');assert.equal(node.delimiter,null);}
if(node.type==='action'||node.type==='semantic_and'){
 const isAction=node.type==='action';const site=(isAction?actions:predicates).find(x=>x[0]===rule&&x[1]===node.code);assert.ok(site,rule+':'+node.code);const key=rule+node.code;assert.ok(!seen.has(key));seen.add(key);
 const start=Buffer.byteLength(closure.slice(0,node.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,node.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+node.code+'}');
 bindings.push({kind:isAction?'action':'checked_positive_predicate',start,end,expected_body:node.code,function_name:site[2],labels:isAction?site[3]:[site[3]],...(!isAction?{cost_label:site[3]}:{})});}
 if(node.expression)inspect(node.expression,rule);for(const child of node.elements??node.alternatives??[])inspect(child,rule);
}
for(const rule of ast.rules)inspect(rule.expression,rule.name);assert.equal(seen.size,actions.length+predicates.length);bindings.sort((a,b)=>a.start-b.start);
const dir=dirname(fileURLToPath(import.meta.url));const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,starts,rules,closureSha256:sha(closure),referenceOnlyConstants:constants,referenceInitializerSha256:sha(initializer),reviewedBindings:bindings};
for(const[file,out] of [[resolve(dir,'qualified.peggy'),closure],[resolve(dir,'reference_initializer.peggy'),initializer],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'bindings.json'),JSON.stringify({version:4,bindings},null,2)+'\n']]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out);}
const parser=peggy.generate(initializer+closure,{allowedStartRules:starts});
console.log(JSON.stringify({rules:selected.length,bindings:bindings.length,closureSha256:sha(closure)}));
// Exact lexical contracts differ before and after the dot, and between
// explicit target aliases and function names. Keep all five start rules in
// the same fixture, with independently decoded UTF16 result vectors.
const inputs=new Set(['','a','A','a.b','a.b.c','a.b.c.d','a.b.c.d.e','a.','a..b','.a','a . b','a/*c*/.b','a. -- line\nb','a/* outer /* nested */ c */.b',' a','a ','AS a','a AS b','AS"a"','AS/*x*/SELECT','AS -- x\n SELECT','AS','asx','AS_','AS$','AS雪','AS\ud800','"a"','"a.b"','"a"."b"','"a""b".C','a."b""c"','"".b','a.""','a.\0','a./*unterminated','é.É','雪.😀','a.\ud800','\ud800.a','"\ud800".a','a."\udfff"','a.\n','a. /*x*/ b', 'a. -- x\rb','a./**/b','a. -- x\r\nb','a. /* /* nested */ */ b']);
const words=[...new Set(constants.flatMap(c=>c.words))].sort();
for(const word of words){inputs.add(word.toUpperCase());inputs.add('"'+word+'"');inputs.add('x.'+word);inputs.add(word+'.x');inputs.add('AS '+word);}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const matrix=[...inputs].map(input=>({input:units(input),results:starts.map((start,i)=>{try{const value=parser.parse(input,{startRule:start});const names=i<2?[value]:value;assert.ok(Array.isArray(names)&&names.length&&names.every(n=>typeof n==='string'&&n.length));return names.map(units);}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return null;}})}));
const groups=[];for(let i=0;i<matrix.length;i+=32)groups.push(matrix.slice(i,i+32));const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
let blood='// Independent Peggy 5.1.1 exact Wode lexical name paths.\nnamespace wood.lang.postgres.lex\npriv struct QualifiedCase{input:Vec<u16>,results:Vec<Option<Vec<Vec<u16>>>>}\n';
blood+='priv fn qualified_case_groups()->u64{'+groups.length+'u64}\npriv fn qualified_cases(group:u64)->Vec<QualifiedCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>qualified_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';groups.forEach((g,i)=>blood+='priv fn qualified_group_'+i+'()->Vec<QualifiedCase>{[\n'+g.map(c=>'    QualifiedCase{input:'+arr(c.input)+',results:['+c.results.map(r=>r?'.Some(['+r.map(arr).join(',')+'])':'.None').join(',')+']},').join('\n')+'\n]}\n');
const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),starts,matrix},null,2)+'\n';
// Deterministic native keyword membership derives from only the exact
// audited upstream declarations. Group by length to avoid decoding malformed
// UTF16 and to keep comparisons bounded (all keys are short ASCII names).
let keywordBlood='// Exact pinned Wode keyword sets; generated by oracle.mjs.\nnamespace wood.lang.postgres.lex.qualified_generated\n';
for(const c of constants){const name=c.name.replace(/[A-Z]/g,m=>'_'+m.toLowerCase());const groups=Map.groupBy(c.words,w=>w.length);keywordBlood+='priv fn keyword_'+name+'(units:Vec<u16>)->bool{\n    match units.len(){\n';for(const [n,ws] of [...groups].sort((a,b)=>a[0]-b[0]))keywordBlood+='        '+n+'u64=>'+ws.map(w=>'units=='+arr(units(w))).join('||\n            ')+',\n';keywordBlood+='        _=>false,\n    }\n}\n';}
for(const[file,out] of [[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/postgres/lex/qualified_reference.blood'),blood],[resolve(dir,'../../pkg/lang/postgres/lex/qualified_keywords.blood'),keywordBlood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out);}
const counts=starts.map((_,i)=>matrix.filter(c=>c.results[i]).length);console.log(JSON.stringify({distinctInputs:matrix.length,cases:matrix.length*starts.length,accepted:counts.reduce((a,b)=>a+b,0),byStartAccepted:counts,keywordCounts:constants.map(c=>c.words.length),jsonSha256:sha(json),bloodSha256:sha(blood),keywordsSha256:sha(keywordBlood)}));
