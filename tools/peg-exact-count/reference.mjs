// Development fixture only: compile fixed audited count/action bodies,
// never arbitrary developer grammars. Resource controls intentionally have
// synthetic typed-hook failures and are not Peggy semantic parity cases.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [peggyRoot,mode='--check']=process.argv.slice(2);assert(peggyRoot&&['--check','--write'].includes(mode));const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));assert.equal(peggy.VERSION,'5.1.1');
const dir=dirname(fileURLToPath(import.meta.url)),source=readFileSync(resolve(dir,'count.peggy'),'utf8');const ast=peggy.parser.parse(source);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
const starts=['Ascii','Unicode','Fallback','HighCount','FailedHook','FixedCount'];assert.deepEqual(ast.rules.map(r=>r.name),starts);
const allowed=new Set(['action','choice','sequence','labeled','text','group','zero_or_more','one_or_more','class','literal','any','repeated']);const bindings=[];
function span(loc,body){const start=Buffer.byteLength(source.slice(0,loc.start.offset-1)),end=Buffer.byteLength(source.slice(0,loc.end.offset+1));assert.equal(Buffer.from(source).subarray(start,end).toString(),'{'+body+'}');return {start,end};}
function visit(n,rule){assert.ok(allowed.has(n.type),n.type);if(n.type==='action'){
 const ordinary=['Ascii','Unicode','Fallback'].includes(rule);assert.equal(n.code,ordinary?' return tag; ':' return \'x\'; ');
 bindings.push({kind:'action',...span(n.codeLocation,n.code),expected_body:n.code,function_name:ordinary?'hook_tag':'hook_x',labels:ordinary?['tag']:[]});}
 if(n.type==='repeated'){assert.equal(n.min,null);assert.equal(n.max.type,'function');assert.equal(n.expression.type,'any');assert.equal(n.delimiter,null);const ordinary=['Ascii','Unicode','Fallback'].includes(rule);const body=ordinary?' return tag.length; ':rule==='HighCount'?' return 1048577; ':rule==='FixedCount'?' return 4; ':' return 0; ';assert.equal(n.max.value,body);bindings.push({kind:'exact_count',...span(n.max.codeLocation,body),expected_body:body,function_name:ordinary?'hook_count':rule==='HighCount'?'hook_high':rule==='FixedCount'?'hook_four':'hook_refuse',labels:ordinary?['tag']:[]});}
 if(n.expression)visit(n.expression,rule);for(const c of n.elements??n.alternatives??[])visit(c,rule);}
for(const r of ast.rules)visit(r.expression,r.name);assert.equal(bindings.length,12);bindings.sort((a,b)=>a.start-b.start);
// Only the four ordinary starts are independently invoked for parity.
const parser=peggy.generate(source,{allowedStartRules:[...starts.slice(0,3),'FixedCount']});
const corpus=[['Ascii',[':', 'a:x','aa:xy','aa:x','aa:xyz','a:😀','aa:😀','aa:\ud800\udfff','a:',':x','aa:ab']],['Unicode',['雪:x','😀:xy','😀:x','😀:😀','😀:xyz','\ud800:x','\udfff:x','a:x','雪:']],['Fallback',[':z','a:xz','aa:x','aa:xyq','aa:xyz','a:xy','a:xzq','😀','',':']],['FixedCount',['','abc','abcd','abcde','😀ab']]];
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const rows=[];for(const [start,inputs] of corpus)for(const input of inputs){try{const value=parser.parse(input,{startRule:start});assert.equal(typeof value,'string');rows.push({start,input:units(input),value:units(value)});}catch(error){if(!(error instanceof parser.SyntaxError))throw error;rows.push({start,input:units(input)});}}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';const expected='namespace wood.examples.peg_exact_count_generated\npriv struct Case{start:u8,input:Vec<u16>,value:Option<Vec<u16>>}\npriv fn cases()->Vec<Case>{[\n'+rows.map(c=>'    Case{start:'+starts.indexOf(c.start)+'u8,input:'+arr(c.input)+',value:'+(c.value?'.Some('+arr(c.value)+')':'.None')+'},').join('\n')+'\n]}\n';const golden=JSON.stringify(rows,null,2)+'\n';
for(const[file,content] of [['bindings.json',JSON.stringify({version:3,bindings},null,2)+'\n'],['golden.json',golden],['../../examples/peg-exact-count-generated/expected.blood',expected]]){const path=resolve(dir,file);if(mode==='--write')writeFileSync(path,content);else assert.equal(readFileSync(path,'utf8'),content);}
const sha=x=>createHash('sha256').update(x).digest('hex');console.log(JSON.stringify({peggy:peggy.VERSION,cases:rows.length,accepted:rows.filter(c=>c.value).length,rejected:rows.filter(c=>!c.value).length,bindings:bindings.length,sourceSha256:sha(source),goldenSha256:sha(golden)}));
