// Independent exact Wode Main parser proof for source-shape controls only.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const checkout=process.argv[2];assert(checkout,'Usage: oracle.mjs PINNED_WODE_CHECKOUT');
const rev='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const rel='packages/wener-miniquery/src/ast/parser.js';
const blob='091805a9dbab608335c9ed7321c73871e5195cd3';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),rev);assert.equal(git('rev-parse',rev+':'+rel),blob);
const path=resolve(checkout,rel),bytes=readFileSync(path);
assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),blob);
const {parse}=await import(pathToFileURL(path).href);
for(const n of [256,257,258]){
 const source=Array.from({length:n},(_,i)=>String(i+1)).join('-');
 let expr=parse(source);
 for(let i=n;i>1;i--){
  assert.equal(expr.type,'binary');assert.equal(expr.op,'-');
  assert.deepEqual(expr.right,{type:'literal',value:i});expr=expr.left;
 }
 assert.deepEqual(expr,{type:'literal',value:1});
 const logic=parse(Array.from({length:n},(_,i)=>'a'+i).join(' OR '));
 assert.deepEqual(logic,{type:'logic',op:'OR',exprs:Array.from({length:n},(_,i)=>({type:'ref',value:['a'+i]}))});
 console.log(JSON.stringify({operands:n,arithmeticHeight:n-1,logicHeight:1,logicLeaves:n}));
}
