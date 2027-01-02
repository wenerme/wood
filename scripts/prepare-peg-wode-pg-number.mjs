#!/usr/bin/env node
// Pinned, trusted action-free upstream slice only. Never generates or runs the
// complete Wode source with opaque host initializers or action blocks.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const [wode, peggyPath, mode] = process.argv.slice(2);
if (!wode || !peggyPath || !['--write','--check'].includes(mode)) throw new Error('usage: node scripts/prepare-peg-wode-pg-number.mjs WODE PEGGY --write|--check');
const require=createRequire(import.meta.url), peggy=require(resolve(peggyPath));
assert.equal(peggy.VERSION,'5.1.1');
const here=resolve(dirname(fileURLToPath(import.meta.url)),'../tools/peg-wode-pg-number');
const origin=JSON.parse(readFileSync(resolve(here,'origin.json'),'utf8'));
const upstream=readFileSync(resolve(wode,origin.postgres.path),'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const exact=origin.postgres.rules.map(rule=>{const part=upstream.slice(rule.start,rule.end);assert.equal(part,rule.source);assert.equal(sha(part),rule.sha256);return part;}).join('');
assert.equal(sha(exact),origin.postgres.closureSha256);
assert.equal(readFileSync(resolve(here,'capture.peggy'),'utf8'),exact);
const ast=peggy.parser.parse(exact);
assert.equal(ast.rules.length,7);assert.equal(ast.imports.length,0);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);
const allowed=new Set(['rule','choice','sequence','labeled','text','group','rule_ref','one_or_more','zero_or_more','optional','class','literal','simple_not']);
function inspect(node){ assert.ok(allowed.has(node.type), node.type); if(node.expression)inspect(node.expression); for(const child of node.elements??node.alternatives??[])inspect(child); }
for(const r of ast.rules)inspect(r);
const parser=peggy.generate(exact,{allowedStartRules:origin.postgres.starts});
const tokens=['','0','1','00','001','1234567890','1.','1.0','.1','0.0','.','..','1..','1..2','1.2.3','1e1','1E+2','1e-2','1.e2','.1e2','1e','1e+','1e-','1e2e3','+1','-1','1_2','0x10','12abc','12$','١٢','１２','∞','NaN'];
const boundaries=['a','Z','_','0','9','$',' ','\t','\r','\n','\0','\x7f','\x80','é','雪','😀','\ud800','\udfff','\ud800\udc00','\udbff\udfff','\u2028','\uFFFF'];
const cases=[];
for(const start of ['numeric_token','integer_token']){
 const inputs=new Set(tokens);
 for(const token of ['0','12','1.','1.2','.3','1e4','1e-4']) for(const tail of boundaries){inputs.add(token+tail);inputs.add(tail+token);}
 for(const input of inputs) cases.push({start,input});
}
const tags=new Set(['','$$','$','$a$','$A0_$','$0$','$9a$','$a-b$','$a$$','$a$b$','$a$b','$$tail','$a','a$','$$$$']);
for(const c of boundaries){tags.add('$'+c+'$');tags.add('$a'+c+'$');tags.add('$'+c+'0$');}
for(const tag of tags) cases.push({start:'dollar_tag',input:tag});
const results=cases.map(c=>{let value=null;try{value=parser.parse(c.input,{startRule:c.start});assert.equal(typeof value,'string');}catch(error){if(!(error instanceof parser.SyntaxError))throw error;}return {...c,value};});
const content=JSON.stringify(results,null,2)+'\n';
const file=resolve(here,'golden.json');if(mode==='--write')writeFileSync(file,content);else assert.equal(readFileSync(file,'utf8'),content);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',');
const expectedBlood='namespace wood.examples.peg_wode_pg_number_generated\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Vec<u16>>}\npriv fn expected_cases()->Vec<ExpectedCase>{[\n'+results.map(c=>`    ExpectedCase{start:${origin.postgres.starts.indexOf(c.start)}u8,input:[${units(c.input)}],value:${c.value===null?'.None':`.Some([${units(c.value)}])`}},`).join('\n')+'\n]}\n';
const bloodFile=resolve(here,'../../examples/peg-wode-pg-number-generated/expected.blood');if(mode==='--write')writeFileSync(bloodFile,expectedBlood);else assert.equal(readFileSync(bloodFile,'utf8'),expectedBlood);
console.log(JSON.stringify({peggy:peggy.VERSION,closure:sha(exact),cases:results.length,accepted:results.filter(x=>x.value!==null).length,rejected:results.filter(x=>x.value===null).length,golden:sha(content),byStart:Object.fromEntries(origin.postgres.starts.map(s=>[s,results.filter(x=>x.start===s).length]))}));
