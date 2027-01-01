// Development-only import syntax and local linking differential. Does not load imported
// modules, evaluate grammar code, invoke Peggy.generate, or run any parser generated from fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const [woodyArg, peggyRoot] = process.argv.slice(2);
if (!woodyArg || !peggyRoot || process.argv.length !== 4) throw new Error('Usage: node scripts/check-peg-import-reference.mjs WOODY_BINARY PEGGY_5_1_1_CHECKOUT');
const woody = path.resolve(woodyArg);
const pins = {
  'lib/parser.js': '7170350632c02f6c0755bfd4e9c7836cc8d7f1a6',
  'lib/peg.js': 'd2a42492cf195e028f545e070173842d56579f11',
  'lib/compiler/visitor.js': 'df8cd284e2e4d36a5b703fccd036bf6653582390',
  'lib/compiler/asts.js': '3b781fd349b1ffa50a192d3cf61d5cc5bcd0e563',
  'lib/compiler/passes/add-imported-rules.js': '2eea4da99716c53db3995f64a88ba2f0cf118795',
  'lib/compiler/passes/report-duplicate-rules.js': '5690486d27493e2afd49e631fedf72f0981865ca',
  'lib/compiler/passes/report-duplicate-imports.js': 'c8db3204c99501d455ceab6541bf5aea2cbe206d',
  'lib/compiler/passes/report-undefined-rules.js': '3fb03bcd7576970567c9162e52176c04201bead5',
  'lib/compiler/passes/report-infinite-repetition.js': '3b58722f914f8ac34aec25584302b5ec9a5c74c5',
  'lib/compiler/passes/fix-library-numbers.js': 'a62db07d41a179f7084fb7b9e24e9b6d6a5cc3bf',
};
for (const [name, expected] of Object.entries(pins)) {
  const bytes = fs.readFileSync(path.join(peggyRoot, name));
  assert.equal(createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex'), expected, name);
}
const require = createRequire(import.meta.url);
const lib = name => require(path.resolve(peggyRoot, name));
const parser = lib('lib/parser.js');
const pass = name => lib(`lib/compiler/passes/${name}.js`);
const block = /const RESERVED_WORDS = \[([\s\S]*?)\];/.exec(fs.readFileSync(path.join(peggyRoot, 'lib/peg.js'), 'utf8'));
assert.ok(block);
const reservedWords = [...block[1].replace(/\/\/[^\n]*/g, '').matchAll(/"[^"]+"/g)].map(m => JSON.parse(m[0]));
const cases = [
  'import "side.js"\nimport num, {n as alias} from "./num.js"\nimport * as ns from "./num.js"\nstart = num alias ns.n',
  'import {x as alias} from "./lib.js"\nstart = alias\nalias = \'x\'',
  'import * as foo from "./a.js"\nimport * as foo from "./b.js"\nstart = foo.one',
  'import foo, * as foo from "./a.js"\nstart = foo foo.n',
  'import {return as result} from "./a.js"\nstart = result',
  'import {x as return} from "./a.js"\nstart = \'x\'',
  'import {} from "./a.js"\nstart = x',
  'import "x.js"\nstart = foo.bar',
  'import * as ns from "./x.js"\nstart = ns.n',
  'import foo from "./x.js"\nstart = foo*',
  'importfoo from "a.js"\nstart=foo',
  'import="a"; start=import',
  'importfoo=\'a\'',
  'import{foo}from"a.js"\nstart=foo',
  'import "a.js" ; start=\'a\'',
  'import /*x*/ * as x from "a.js"\nstart=x.y',
  'import { "x" as y } from "a.js"\nstart=y',
  'import {foo,} from "a.js"\nstart=foo',
  'import {} from "a.js";start=\'a\'',
  '  // leading\r\nimport {n as n2} from "./雪.js";\r\n\nimport "😀.js"\r\nstart = n2',
  'import * as foo from "./a.js"\nimport * as foo from "./b.js"\nimport * as foo from "./c.js"\nstart=foo.n',
  'import {x as a} from "a.js"\nimport {y as a} from "b.js"\nstart=a',
  'start=\'a\'\nimport "a.js"', // newline can continue preceding expression, not an import declaration
];
const invalidSyntax = [
  'import from "a.js"\nstart=\'a\'', 'import {foo} "a.js"\nstart=foo',
  'import { "x" } from "a.js"\nstart=x', 'import {,} from "a.js"\nstart=\'a\'',
  'import "a.js";; start=\'a\'', 'start=\'a\';\nimport "a.js"',
];
function span(source, loc) {return {start: Buffer.byteLength(source.slice(0, loc.start.offset)), end: Buffer.byteLength(source.slice(0, loc.end.offset))};}
const units = s => Array.from({length:s.length}, (_,i)=>s.charCodeAt(i));
function imports(source, ast) {
  return ast.imports.map(entry => ({
    span:span(source,entry.location), module_span:span(source,entry.from.location), module:units(entry.from.module),
    bindings:entry.what.map(binding=>{
      const b={kind:({import_binding_default:'default',import_binding_all:'all',import_binding:'named',import_binding_rename:'rename'})[binding.type],binding:{units:units(binding.binding),span:span(source,binding.location)}};
      if(binding.type==='import_binding_rename') b.imported={units:units(binding.rename),span:span(source,binding.renameLocation)};
      return b;
    }),
  }));
}
function compareNative(source, mode) {
  const r=spawnSync(woody,['peg',mode,'-'],{input:source,encoding:'utf8',timeout:10000,maxBuffer:2*1024*1024});
  if(r.error)throw r.error;
  assert.ok([0,2].includes(r.status),`${source}: ${r.stderr}`);
  return {status:r.status,value:r.stdout.trim()?JSON.parse(r.stdout):null,errors:r.stderr.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s))};
}
function reference(source,ast) {
  const out=[];
  const session={errors:0,error(message,loc,related){this.errors++;out.push({kind:current,span:span(source,loc),...(related?.length?{related:span(source,related[0].location)}:{})});},warning(){}};
  let current;
  pass('add-imported-rules')(ast,{},session);
  // Scoped oracle here: name/import passes and external consumption; no generation.
  for(const [kind, name] of [['duplicate-rule','report-duplicate-rules'],['duplicate-module','report-duplicate-imports'],['undefined-rule','report-undefined-rules'],['infinite-repetition','report-infinite-repetition'],['unknown-module','fix-library-numbers']]){
    current=kind; pass(name)(ast,{},session); if(session.errors)break;
  }
  return out;
}
for(const source of cases) {
  let ast;
  try{ast=parser.parse(source,{reservedWords});}
  catch(error){const actual=compareNative(source,'check');assert.equal(actual.status,2,source);assert.equal(actual.errors[0].kind,'syntax',source);assert.deepEqual(actual.errors[0].span,span(source,error.location),source);continue;}
  const actualAst=compareNative(source,'ast');assert.equal(actualAst.status,0,source);assert.deepEqual(actualAst.value.imports,imports(source,ast),source);
  const expected=reference(source,ast);
  const actual=compareNative(source,'check');
  assert.equal(actual.status,expected.length?2:0,source);
  assert.deepEqual(actual.errors.map(({kind,span,related})=>({kind,span,...(related?{related}:{})})),expected,source);
  if(!expected.length&&ast.imports.length) assert.equal(actual.value.external_resolution_required,true,source);
}
for(const source of invalidSyntax){assert.throws(()=>parser.parse(source,{reservedWords}),source);assert.equal(compareNative(source,'ast').status,2,source);}
console.log(`${cases.length} pinned import syntax/local semantic cases + ${invalidSyntax.length} malformed syntax cases; no module execution`);
