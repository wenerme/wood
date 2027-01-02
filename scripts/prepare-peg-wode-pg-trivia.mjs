#!/usr/bin/env node
// The full Wode source is parsed structurally, never generated/evaluated.
// Only five checked action-free rules form the trusted Peggy reference.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const [wode, peggyPath, mode] = process.argv.slice(2);
if (!wode || !peggyPath || !['--write','--check'].includes(mode)) throw new Error('usage: node scripts/prepare-peg-wode-pg-trivia.mjs WODE PEGGY --write|--check');
const require=createRequire(import.meta.url), peggy=require(resolve(peggyPath));
assert.equal(peggy.VERSION,'5.1.1');
const here=resolve(dirname(fileURLToPath(import.meta.url)),'../tools/peg-wode-pg-trivia');
const path='packages/wener-miniquery/src/postgres/grammar/tokens.peggy';
const sha=s=>createHash('sha256').update(s).digest('hex');
const source=readFileSync(resolve(wode,path),'utf8');
const gitBlob=createHash('sha1').update(`blob ${Buffer.byteLength(source)}\0`).update(source).digest('hex');
assert.equal(gitBlob,'cb292113a3fb94991001fd63cabdfeae28ee1fcb');
const starts=['string_continuation','_','line_comment','block_comment','EOF'];
const parsed=peggy.parser.parse(source);
const rules=parsed.rules.filter(r=>starts.includes(r.name)).map(r=>{const start=r.location.start.offset,end=r.location.end.offset;const text=source.slice(start,end);return {name:r.name,start,end,unit:'utf16',sha256:sha(text),source:text};});
assert.equal(rules.length,5);
const exact=rules.map(r=>r.source).join('\n'); // spans already end in LF
const origin={revision:'52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d',peggyVersion:peggy.VERSION,path,blob:gitBlob,starts,rules,closureSha256:sha(exact)};
function record(file,content){const location=resolve(here,file);if(mode==='--write')writeFileSync(location,content);else assert.equal(readFileSync(location,'utf8'),content,file);}
record('origin.json',JSON.stringify(origin,null,2)+'\n');record('capture.peggy',exact);
const ast=peggy.parser.parse(exact);assert.equal(ast.rules.length,5);assert.equal(ast.imports.length,0);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);
const allowed=new Set(['rule','choice','sequence','group','rule_ref','zero_or_more','one_or_more','optional','class','literal','simple_not','any']);
function inspect(node){assert.ok(allowed.has(node.type),node.type);if(node.expression)inspect(node.expression);for(const child of node.elements??node.alternatives??[])inspect(child);if(node.type==='rule_ref')assert.ok(starts.includes(node.name));}
for(const r of ast.rules)inspect(r);
const parser=peggy.generate(exact,{allowedStartRules:starts});
const common=['',' ','\t','\r','\n','\r\n','\n\r','\f','\v','\0','\u00a0','\u2028','\u2029','\uFEFF','雪','😀','\ud800','\udfff','--','--x','--\n','--\r\n','--\0','/* */','/**/','/*','*/','/*a*/','/*/* nested */*/','/* outer /* inner */ tail */','/*a/*b/*c*/b*/a*/','/*/*/','/* */*/','/*\0*/','/*--\n*/','/*😀*/','--/* */','--雪','/*\ud800*/','/*\udfff*/'];
const matrix=Object.fromEntries(starts.map(s=>[s,new Set(common)]));
for(const a of ['',' ','\t','\f','\v','--x','--','/*x*/','\u00a0','\0']) for(const b of ['\n','\r','\r\n','\n--tail','\n ','x']) matrix.string_continuation.add(a+b);
for(const a of [' ','\n','--a\r\n','/*a*/','/*a/*b*/c*/','']) for(const b of ['--b','/*b*/','\t','x','\0','\u2028']) matrix._.add(a+b);
for(const c of ['a','雪','😀','\ud800','\udfff','\r','\n','\0','\u2028','--','/*','*/']) {matrix.line_comment.add('--'+c);matrix.line_comment.add('--'+c+'z');matrix.block_comment.add('/*'+c+'*/');}
for(const depth of [1,2,3,4,8,12]){const nested='/*'.repeat(depth)+'x'+'*/'.repeat(depth);matrix.block_comment.add(nested);matrix.block_comment.add(nested.slice(0,-2));matrix._.add(' '+nested+'\n');}
matrix.EOF=new Set(['','a','\0','\n','😀','\ud800','\udfff']);
function tag(v){if(v===undefined)return ['undefined'];if(v===null)return ['null'];if(typeof v==='string')return ['text',v];assert.ok(Array.isArray(v));return ['list',v.map(tag)];}
const cases=[];for(const start of starts)for(const input of matrix[start]){let accepted=true,value;try{value=tag(parser.parse(input,{startRule:start}));}catch(error){if(!(error instanceof parser.SyntaxError))throw error;accepted=false;value=null;}cases.push({start,input,accepted,value});}
const json=JSON.stringify(cases,null,2)+'\n';record('golden.json',json);
const ns='wood.examples.peg_wode_pg_trivia_generated';const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',');
function capture([kind,v]){switch(kind){case'undefined':return '.Undefined';case'null':return '.Null';case'text':return `.Text{units:[${units(v)}]}`;case'list':return `.List{items:[${v.map(capture).join(',')}]}`;default:throw Error(kind);}}
const blood=`namespace ${ns}\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\npriv fn expected_cases()->Vec<ExpectedCase>{[\n`+cases.map(c=>`    ExpectedCase{start:${starts.indexOf(c.start)}u8,input:[${units(c.input)}],value:${c.accepted?`.Some(${capture(c.value)})`:'.None'}},`).join('\n')+'\n]}\n';
record('../../examples/peg-wode-pg-trivia-generated/expected.blood',blood);
console.log(JSON.stringify({peggy:peggy.VERSION,closure:sha(exact),cases:cases.length,accepted:cases.filter(c=>c.accepted).length,rejected:cases.filter(c=>!c.accepted).length,golden:sha(json),byStart:Object.fromEntries(starts.map(s=>[s,cases.filter(c=>c.start===s).length]))}));
