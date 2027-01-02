// Pinned diagnostic/oracle for the full Wode PostgreSQL string_literal.
// Whole upstream grammar is parsed only. Only exact seven-rule closure with
// seven fixed reviewed executable sites is generated and run by Peggy.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check']=process.argv.slice(2);assert(checkout&&peggyRoot&&['--write','--check'].includes(mode));
const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>createHash('sha256').update(x).digest('hex');const blob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d',path='packages/wener-miniquery/src/postgres/grammar/tokens.peggy',expected='cb292113a3fb94991001fd63cabdfeae28ee1fcb';const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);assert.equal(git('rev-parse',revision+':'+path),expected);
const bytes=readFileSync(resolve(checkout,path));assert.equal(blob(bytes),expected);const text=bytes.toString('utf8'),upstream=peggy.parser.parse(text);
const selected=['ident_start','ident_tag_part','string_literal','single_quoted_string','string_continuation','dollar_tag','line_comment'];const rules=upstream.rules.filter(r=>selected.includes(r.name)).map(r=>{const start=r.location.start.offset,end=r.location.end.offset,source=text.slice(start,end);return {name:r.name,start,end,unit:'utf16',source,sha256:sha(source)};});assert.deepEqual(rules.map(r=>r.name),selected);
const closure=rules.map(r=>r.source).join('\n'),ast=peggy.parser.parse(closure);assert.equal(ast.rules.length,7);assert.equal(ast.imports.length,0);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);
const allowed=new Set(['action','choice','sequence','labeled','text','group','rule_ref','one_or_more','zero_or_more','optional','class','literal','any','semantic_not','semantic_and','repeated']);
const reviewed=new Map([
 ['action: return [first, ...rest].join(""); ',{function_name:'hook_pg_strings_join',labels:['first','rest'],rule:'string_literal',kind:'action'}],
 ['action: return content; ',{function_name:'hook_pg_dollar_content',labels:['tag','content'],rule:'string_literal',kind:'action'}],
 ['semantic_not: return input.startsWith(tag, offset()); ',{function_name:'hook_pg_tag_matches',labels:['tag'],rule:'string_literal',kind:'negative_predicate'}],
 ['semantic_and: return input.startsWith(tag, offset()); ',{function_name:'hook_pg_tag_matches',labels:['tag','content'],rule:'string_literal',kind:'positive_predicate'}],
 ['action: return "\'"; ',{function_name:'hook_pg_double_apostrophe',labels:[],rule:'single_quoted_string',kind:'action'}],
 ['action: return parts.join(""); ',{function_name:'hook_pg_string_join',labels:['parts'],rule:'single_quoted_string',kind:'action'}],
]);const bindings=[],seen=new Set();let countSite=null;
function siteSpan(loc,body){const start=Buffer.byteLength(closure.slice(0,loc.start.offset-1)),end=Buffer.byteLength(closure.slice(0,loc.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+body+'}');return {start,end};}
function inspect(node,rule){assert.ok(allowed.has(node.type),node.type);if(node.type==='rule_ref')assert.ok(selected.includes(node.name));if(node.type==='action'||node.type.startsWith('semantic_')){const key=node.type+':'+node.code,site=reviewed.get(key);assert.ok(site);assert.equal(site.rule,rule);assert.ok(!seen.has(key));seen.add(key);bindings.push({kind:site.kind,...siteSpan(node.codeLocation,node.code),expected_body:node.code,function_name:site.function_name,labels:site.labels});}
 if(node.type==='repeated'){assert.equal(rule,'string_literal');assert.equal(node.min,null);assert.equal(node.max.type,'function');assert.equal(node.max.value,' return tag.length; ');assert.equal(node.expression.type,'any');assert.equal(node.delimiter,null);assert.equal(countSite,null);countSite={kind:'exact_count_proposed',...siteSpan(node.max.codeLocation,node.max.value),expected_body:node.max.value,function_name:'hook_pg_tag_units',labels:['tag','content'],operand:'any_utf16_unit',delimiter:false};}
 if(node.expression)inspect(node.expression,rule);for(const child of node.elements??node.alternatives??[])inspect(child,rule);if(node.delimiter)inspect(node.delimiter,rule);}
for(const r of ast.rules)inspect(r.expression,r.name);assert.equal(seen.size,6);assert.ok(countSite);bindings.sort((a,b)=>a.start-b.start);
// Exact trusted reviewed actions and pure count/predicates only. This is an
// independent future acceptance oracle, not a Wood implementation claim.
const parser=peggy.generate(closure,{allowedStartRules:['string_literal']});
const inputs=new Set(['',"''","'a'","'a''b'","'a'\n'b'","'a'\r\n'b'","'a' --note\n'b'","'a'--note\n'b'","'a' /*note*/\n'b'","'a' 'b'","'a'\n 'b'\n'c'","'a'\n''","'a'\n'b","'a'\0'b'","'\\n'","E'a'",'$$','$$$$','$$abc$$','$tag$x$tag$','$tag$$tag$','$Tag$x$tag$','$tag$x$Tag$','$a$x$b$$a$','$a$x$a$tail','$a$no close','$1$x$1$','$😀$body$😀$','$😀$body$','$\ud800$body$\ud800$','$a$\0$a$']);
const tags=['','a','Tag','_','a9','雪','😀','\ud800','\udfff','A$','0','a-b'];const bodies=['','x','\n','\r\n',"'",'$$','$x$','\\n','雪','😀','\ud800','\udfff','\0'];
for(const tag of tags){const d='$'+tag+'$';for(const body of bodies)inputs.add(d+body+d);inputs.add(d+'x'+d.slice(0,-1));inputs.add(d+'x'+d+'tail');}
for(const separator of ['\n','\r','\r\n','\n\n','\t\n','--x\n',' --x\r\n','/*x*/\n','\n/*x*/',' ','\t','\u2028','\0']){inputs.add("'a'"+separator+"'b'");inputs.add("''"+separator+"''");}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const cases=[...inputs].map(input=>{try{const value=parser.parse(input);assert.equal(typeof value,'string');return {units:units(input),value:units(value)};}catch(error){if(!(error instanceof parser.SyntaxError))throw error;return {units:units(input)};}});
// Independent fixed synthetic count semantics (no arbitrary input code).
const synthetic=[
 {grammar:"Start = tag:$('a'*) ':' .|{ return tag.length; }| { return tag; }",inputs:[':', 'a:x','aa:xy','aa:x','aa:xyz','aa:😀']},
 {grammar:"Start = tag:$([^\\x00-\\x7f]u) ':' .|{ return tag.length; }| { return tag; }",inputs:['雪:x','😀:xy','😀:x','😀:😀','😀:xyz','\ud800:x']},
 {grammar:"Start = tag:$('a'*) ':' rest:.|{ return tag.length; }| { return rest.join(''); }",inputs:[':', 'a:x','aa:xy','aa:x','aa:xyz','a:😀','aa:😀','aa:\ud800\udfff']},
 {grammar:"Start = tag:$([^\\x00-\\x7f]u) ':' rest:.|{ return tag.length; }| { return rest.join(''); }",inputs:['雪:x','😀:xy','😀:x','😀:😀','😀:xyz','\ud800:x']},
 {grammar:"Start = tag:$('a'*) ':' (.|{ return tag.length; }| 'z' / .*)",inputs:[':z','a:xz','aa:x','aa:xyq']},
 {grammar:"Start = 'x' .|{ return offset(); }|",inputs:['x','xy']},
 {grammar:"Start = 'x' &{ return true; } .|{ return offset(); }|",inputs:['x','xy']},
 {grammar:'Start = .|{ return -1; }|',inputs:['','x']},
 {grammar:'Start = .|{ return 1.5; }|',inputs:['','x','xy']},
 {grammar:'Start = .|{ return NaN; }|',inputs:['','x']},
 {grammar:'Start = .|{ return 4294967297; }|',inputs:['','x','xy']},
];
function tagged(value){if(value===undefined)return ['undefined'];if(value===null)return ['null'];if(typeof value==='string')return ['text',units(value)];assert.ok(Array.isArray(value));return ['list',value.map(tagged)];}
const syntheticCases=synthetic.map(s=>{const p=peggy.generate(s.grammar);return {grammar:s.grammar,cases:s.inputs.map(input=>{try{return {units:units(input),value:tagged(p.parse(input))}}catch(error){if(!(error instanceof p.SyntaxError))throw error;return {units:units(input)};}})};});
const dir=dirname(fileURLToPath(import.meta.url));const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,rules,closureSha256:sha(closure),reviewedV2Sites:bindings,proposedCountSite:countSite};const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),cases},null,2)+'\n';
for(const[file,out] of [['string_literal.peggy',closure],['origin.json',JSON.stringify(origin,null,2)+'\n'],['bindings-v2-blocked.json',JSON.stringify({version:2,bindings},null,2)+'\n'],['future-cases.json',json],['synthetic-exact-count.json',JSON.stringify(syntheticCases,null,2)+'\n']]){const target=resolve(dir,file);if(mode==='--write')writeFileSync(target,out);else assert.equal(readFileSync(target,'utf8'),out);}
console.log(JSON.stringify({rules:7,reviewedActionPredicateSites:6,reviewedDynamicCountSites:1,closureSha256:sha(closure),cases:cases.length,accepted:cases.filter(c=>c.value).length,rejected:cases.filter(c=>!c.value).length,syntheticCases:syntheticCases.reduce((n,s)=>n+s.cases.length,0),goldenSha256:sha(json),syntheticSha256:sha(JSON.stringify(syntheticCases,null,2)+'\n')}));
