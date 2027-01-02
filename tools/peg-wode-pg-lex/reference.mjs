#!/usr/bin/env node
// Project existing independently generated Peggy golden matrices into the
// public recognition-only test inventory. Never execute grammar code here.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const [mode,numberPath=resolve(root,'tools/peg-wode-pg-number/golden.json'),triviaPath=resolve(root,'tools/peg-wode-pg-trivia/golden.json')]=process.argv.slice(2);
if(!['--write','--check'].includes(mode))throw Error('usage: node reference.mjs --write|--check [number-golden.json trivia-golden.json]');
const sha=s=>createHash('sha256').update(s).digest('hex');
const numberText=readFileSync(numberPath,'utf8'),triviaText=readFileSync(triviaPath,'utf8');
assert.equal(sha(numberText),'b81806443bf79ae6fcd052cec7bd38428fa59fbe03e4bb15994b359bbde540a1');
assert.equal(sha(triviaText),'b2215a76431eb57ec21682143d9e8e321efd72739f33f5cd094476ed2ec5fc90');
const numbers=JSON.parse(numberText),trivia=JSON.parse(triviaText);
assert.equal(numbers.length,753);assert.equal(trivia.length,300);
const names=['numeric_token','integer_token','dollar_tag','string_continuation','_','line_comment','block_comment','EOF'];
const rows=[...numbers.map(c=>{if(c.value!==null)assert.equal(c.value,c.input);return {start:c.start,input:c.input,accepted:c.value!==null};}),...trivia.map(c=>({start:c.start,input:c.input,accepted:c.accepted}))];
const counts=Object.fromEntries(names.map(s=>[s,{cases:rows.filter(c=>c.start===s).length,accepted:rows.filter(c=>c.start===s&&c.accepted).length}]));
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i)+'u16').join(',');
const groupSize=96,groups=Math.ceil(rows.length/groupSize);
let blood='// Derived from pinned independent Peggy golden cases; regenerate with tools/peg-wode-pg-lex/reference.mjs.\nnamespace wood.lang.postgres.lex\npriv struct ReferenceCase{start:u8,input:Vec<u16>,accepted:bool}\n';
for(let group=0;group<groups;group++){
 blood+=`priv fn reference_group_${group}()->Vec<ReferenceCase>{[\n`+rows.slice(group*groupSize,(group+1)*groupSize).map(c=>{assert.ok(names.includes(c.start));return `    ReferenceCase{start:${names.indexOf(c.start)}u8,input:[${units(c.input)}],accepted:${c.accepted}},`;}).join('\n')+'\n]}\n';
}
blood+=`priv fn reference_group_count()->u64{${groups}u64}\npriv fn reference_cases(group:u64)->Vec<ReferenceCase>{\n    match group{\n`+Array.from({length:groups},(_,i)=>`        ${i}u64=>reference_group_${i}(),`).join('\n')+'\n        _=>[],\n    }\n}\n';
const path=resolve(root,'pkg/lang/postgres/lex/reference.blood');if(mode==='--write')writeFileSync(path,blood);else assert.equal(readFileSync(path,'utf8'),blood);
console.log(JSON.stringify({cases:rows.length,accepted:rows.filter(c=>c.accepted).length,rejected:rows.filter(c=>!c.accepted).length,groups,counts,referenceSha256:sha(blood),numberGoldenSha256:sha(numberText),triviaGoldenSha256:sha(triviaText)}));
