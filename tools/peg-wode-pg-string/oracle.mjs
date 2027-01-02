// Exact pinned Wode PostgreSQL single_quoted_string oracle. Never evaluate
// the full string_literal rule (dynamic bounds and tag predicates), upstream
// initializers, or any action beyond the two fixed reviewed bodies below.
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
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d',path='packages/wener-miniquery/src/postgres/grammar/tokens.peggy',expected='cb292113a3fb94991001fd63cabdfeae28ee1fcb';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);assert.equal(git('rev-parse',revision+':'+path),expected);
const bytes=readFileSync(resolve(checkout,path));assert.equal(blob(bytes),expected);const text=bytes.toString('utf8');
const upstream=peggy.parser.parse(text);const rule=upstream.rules.find(r=>r.name==='single_quoted_string');assert.ok(rule);
const start=rule.location.start.offset,end=rule.location.end.offset,closure=text.slice(start,end);
const ast=peggy.parser.parse(closure);assert.equal(ast.rules.length,1);assert.equal(ast.imports.length,0);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);
// Explicitly account for excluded surrounding string_literal semantics using
// structure only. The second alternative's dynamic bound is not evaluated.
const full=upstream.rules.find(r=>r.name==='string_literal');assert.ok(full);const excluded={start:full.location.start.offset,end:full.location.end.offset,unit:'utf16',semanticPredicates:[],dynamicBounds:[],closureRules:[]};
function inspectExcluded(node){if(node.type==='semantic_and'||node.type==='semantic_not')excluded.semanticPredicates.push(node.code);if(node.type==='repeated'){for(const b of [node.min,node.max])if(b?.type==='function')excluded.dynamicBounds.push(b.value??b.code);}if(node.expression)inspectExcluded(node.expression);for(const c of node.elements??node.alternatives??[])inspectExcluded(c);if(node.delimiter)inspectExcluded(node.delimiter);}
inspectExcluded(full.expression);
const dependencyNames=new Set();const byName=new Map(upstream.rules.map(r=>[r.name,r]));
function refs(node){if(node.type==='rule_ref')closureVisit(node.name);if(node.expression)refs(node.expression);for(const child of node.elements??node.alternatives??[])refs(child);if(node.delimiter)refs(node.delimiter);}
function closureVisit(name){if(dependencyNames.has(name))return;dependencyNames.add(name);const found=byName.get(name);assert.ok(found);refs(found.expression);}
closureVisit('string_literal');excluded.closureRules=upstream.rules.filter(r=>dependencyNames.has(r.name)).map(r=>r.name);assert.deepEqual(excluded.closureRules,['ident_start','ident_tag_part','string_literal','single_quoted_string','string_continuation','dollar_tag','line_comment']);
assert.equal(excluded.semanticPredicates.length,2);assert.ok(excluded.semanticPredicates.every(c=>c===' return input.startsWith(tag, offset()); '));assert.ok(excluded.dynamicBounds.length>=1);
const reviewed=new Map([
 [' return "\'"; ',{function_name:'hook_pg_double_apostrophe',labels:[],shape:'literal'}],
 [' return parts.join(""); ',{function_name:'hook_pg_string_join',labels:['parts'],shape:'sequence'}],
]);const allowed=new Set(['action','choice','sequence','labeled','group','zero_or_more','class','literal']);const bindings=[],seen=new Set();
function inspect(node){assert.ok(allowed.has(node.type),node.type);if(node.type==='action'){
 const site=reviewed.get(node.code);assert.ok(site);assert.equal(site.shape,node.expression.type);assert.ok(!seen.has(node.code));seen.add(node.code);
 if(site.function_name==='hook_pg_double_apostrophe')assert.equal(node.expression.value,"''");
 if(site.function_name==='hook_pg_string_join')assert.equal(node.expression.elements[1].label,'parts');
 const start=Buffer.byteLength(closure.slice(0,node.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,node.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+node.code+'}');bindings.push({kind:'action',start,end,expected_body:node.code,function_name:site.function_name,labels:site.labels});}
 if(node.expression)inspect(node.expression);for(const child of node.elements??node.alternatives??[])inspect(child);}
inspect(ast.rules[0].expression);assert.equal(seen.size,2);bindings.sort((a,b)=>a.start-b.start);
const parser=peggy.generate(closure,{allowedStartRules:['single_quoted_string']});
const inputs=new Set(['',"'","''","'''","''''","'''''","''''''","'abc'","'a''b'","'a''''b'","'a''b''c'","'a' 'b'","'a'\n'b'","'a'--comment\n'b'","'a'/*x*/\n'b'"," 'a'","'a' ",'"x"','`x`','[x]','$$x$$','$tag$x$tag$',"E'a'","e'a'","U&'a'","'\\n'","'\\'","'a\\'b'","'a\0b'","'😀'","'\ud800'","'\udc00'","'\ud800\udc00'","'a\ud800''\udc00'","'a\r\nb'","'\u2028'","'\u2029'"]);
for(let i=0;i<128;i++){const c=String.fromCharCode(i);inputs.add(c);inputs.add("'"+c+"'");inputs.add("'a"+c+"'b'");}
let state=0xd1cba751;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state>>>16)%n};const alphabet=["'","''",'a','Z','\\','0',' ','\t','\n','\r','\0','😀','é','\ud800','\udc00'];
for(let i=0;i<400;i++){let body='',len=pick(16);for(let j=0;j<len;j++)body+=alphabet[pick(alphabet.length)];inputs.add("'"+body+"'");if(i%5===0)inputs.add("'"+body);}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const cases=[...inputs].map(input=>{try{const value=parser.parse(input,{startRule:'single_quoted_string'});assert.equal(typeof value,'string');return {units:units(input),value:units(value)};}catch(error){if(!(error instanceof parser.SyntaxError))throw error;return {units:units(input)};}});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']',groups=[];for(let i=0;i<cases.length;i+=64)groups.push(cases.slice(i,i+64));
let blood='// Exact independent Peggy 5.1.1 PostgreSQL single_quoted_string oracle.\nnamespace wood.lang.postgres.lex\npriv struct StringCase{input:Vec<u16>,value:Option<Vec<u16>>}\n';blood+='priv fn string_case_groups()->u64{'+groups.length+'u64}\npriv fn string_cases(group:u64)->Vec<StringCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>string_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';groups.forEach((g,i)=>blood+='priv fn string_group_'+i+'()->Vec<StringCase>{[\n'+g.map(c=>'    StringCase{input:'+arr(c.units)+',value:'+(c.value?'.Some('+arr(c.value)+')':'.None')+'},').join('\n')+'\n]}\n');
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,start,end,unit:'utf16',closureSha256:sha(closure),reviewedBindings:bindings,excludedStringLiteral:excluded};const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),cases},null,2)+'\n';const dir=dirname(fileURLToPath(import.meta.url));
for(const[file,out] of [[resolve(dir,'string.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/postgres/lex/string_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out);}
console.log(JSON.stringify({rules:1,actions:2,cases:cases.length,accepted:cases.filter(c=>c.value).length,rejected:cases.filter(c=>!c.value).length,closureSha256:sha(closure),jsonSha256:sha(json),bloodSha256:sha(blood),excluded}));
