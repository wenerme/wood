// Independent cross-check against the actual committed complete Wode parser
// and formatter. Bun resolves the repository's imported TypeScript modules;
// no database modules are imported and no SQL is executed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import crypto from 'node:crypto';
const [checkout]=process.argv.slice(2);assert(checkout);
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),revision);
const root='packages/wener-miniquery/src/sqlite/';
function verify(path,expected){
 const p=root+path;const b=readFileSync(resolve(checkout,p));
 const hash=crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
 assert.equal(git('rev-parse',revision+':'+p),expected);assert.equal(hash,expected);
}
verify('parser.js','ccec30514e9b85c039e732aa13f409750a4a75ab');
verify('ddl/format.ts','02b3102f44eea70a6117cc50aabe56ddba61a399');
verify('formatQuery.ts','3e5d730502109dd3040faa7facb82ef18694101e');
verify('names.ts','48be9abce429e7e9b9915919d9d17c99d1da57f4');
verify('syntax.ts','52a96d1461c8cc85a239ceed449334cb68c3721b');
const {parse}=await import(pathToFileURL(resolve(checkout,root+'parser.js')).href);
const {formatSqliteDdl}=await import(pathToFileURL(resolve(checkout,root+'ddl/format.ts')).href);
const cases=JSON.parse(readFileSync(resolve(dirname(fileURLToPath(import.meta.url)),'cases.json'),'utf8'));
let matched=0,fullOutsideScope=0,fullRejected=0;
const text=units=>String.fromCharCode(...units);
const prefix='CREATE TABLE t(x ';
const suffix=')';
function rebase(clause){
 const shift=loc=>({start:loc.start-prefix.length,end:loc.end-prefix.length});
 return {...clause,loc:shift(clause.loc),clauses:clause.clauses.map(c=>({...c,loc:shift(c.loc)}))};
}
for(const c of cases){
 let parsed;
 try{parsed=parse(prefix+text(c.input)+suffix,{locations:true});}
 catch(e){if(!(e instanceof SyntaxError))throw e;assert.equal(c.status,'Mismatch');fullRejected++;continue}
 if(c.status==='Accepted'){
  assert.equal(parsed.length,1);
  const stmt=parsed[0];assert.equal(stmt.type,'CreateTable');assert.equal(stmt.columns.length,1);
  const [constraint]=stmt.columns[0].constraints;assert.equal(constraint.type,'ColumnReferences');
  assert.deepEqual(rebase(constraint.references),c.ast);
  assert.equal(formatSqliteDdl(stmt),'CREATE TABLE t (x '+text(c.formatted)+')');
  matched++;
 }else{fullOutsideScope++}
}
assert.equal(matched,588);
console.log(JSON.stringify({matched,fullOutsideScope,fullRejected,revision}));
