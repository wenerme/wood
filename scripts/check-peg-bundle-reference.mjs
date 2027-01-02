// Development-only structural multi-source oracle. Wode grammar host code
// is not evaluated; just pinned grammar parsing and semantic check passes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';

const [probeArg, wode, peggyRoot] = process.argv.slice(2);
if (!probeArg || !wode || !peggyRoot || process.argv.length !== 5) {
    throw new Error('Usage: node scripts/check-peg-bundle-reference.mjs PROBE_BINARY_OR_- WODE_CHECKOUT PEGGY_5_1_1_CHECKOUT');
}
const probe = probeArg === '-' ? null : path.resolve(probeArg);
const pins = {
    'lib/parser.js':'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6',
    'lib/peg.js':'d2a42492cf195e028f545e070173842d56579f11',
    'lib/compiler/asts.js':'3b781fd349b1ffa50a192d3cf61d5cc5bcd0e563',
    'lib/compiler/visitor.js':'df8cd284e2e4d36a5b703fccd036bf6653582390',
    'lib/compiler/passes/report-duplicate-rules.js':'5690486d27493e2afd49e631fedf72f0981865ca',
    'lib/compiler/passes/report-undefined-rules.js':'3fb03bcd7576970567c9162e52176c04201bead5',
    'lib/compiler/passes/report-infinite-recursion.js':'16f88df26cd1f8fc028dca504ebe05ec0b380672',
    'lib/compiler/passes/report-infinite-repetition.js':'3b58722f914f8ac34aec25584302b5ec9a5c74c5',
    'lib/compiler/passes/report-duplicate-labels.js':'204e9c7ee0600522aadc33b1a2a089bb105f7e54',
    'lib/compiler/passes/report-incorrect-plucking.js':'443f354d7e6b90c8ab947422d91b32216e3e29b1',
};
// Exact pinned source hashes, not a semver assertion alone.
const blob = bytes => createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
for (const [file, expected] of Object.entries(pins)) assert.equal(blob(fs.readFileSync(path.join(peggyRoot,file))), expected, file);
const require = createRequire(import.meta.url);
const lib = name => require(path.resolve(peggyRoot, name));
const parser = lib('lib/parser.js');
const asts = lib('lib/compiler/asts.js');
const moduleSource = fs.readFileSync(path.join(peggyRoot,'lib/peg.js'),'utf8');
const reservedBlock = /const RESERVED_WORDS = \[([\s\S]*?)\];/.exec(moduleSource);
assert.ok(reservedBlock);
const reservedWords = [...reservedBlock[1].replace(/\/\/[^\n]*/g,'').matchAll(/"[^"]+"/g)].map(m=>JSON.parse(m[0]));
const passes = [
    ['duplicate-rule','report-duplicate-rules'],
    ['undefined-rule','report-undefined-rules'],
    ['left-recursion','report-infinite-recursion'],
    ['duplicate-label','report-duplicate-labels'],
    ['infinite-repetition','report-infinite-repetition'],
    ['invalid-pluck','report-incorrect-plucking'],
];
function location(sources, loc) {
    if (!loc) return null;
    const index = sources.findIndex(x=>x.name===loc.source);
    assert.ok(index>=0,'Lost Peggy source identity');
    const text=sources[index].text;
    return {source_index:index,source_name:loc.source,
        start:Buffer.byteLength(text.slice(0,loc.start.offset)),end:Buffer.byteLength(text.slice(0,loc.end.offset))};
}
function expressionCount(node) {
    return 1+(node.expression?expressionCount(node.expression):0)+(node.delimiter?expressionCount(node.delimiter):0)+
        (node.elements??[]).reduce((n,x)=>n+expressionCount(x),0)+(node.alternatives??[]).reduce((n,x)=>n+expressionCount(x),0);
}
function reference(sources) {
    const parsed=sources.map(s=>parser.parse(s.text,{grammarSource:s.name,reservedWords}));
    assert.ok(parsed.every(g=>g.imports.length===0),'Bundle profiles must not have module imports');
    const init=parsed.filter(g=>g.initializer).length;
    const top=parsed.filter(g=>g.topLevelInitializer).length;
    const ast=asts.combine(parsed);
    const diagnostics=[];
    for (const [kind, name] of passes) {
        const session={errors:0,error(message,loc,related){
            this.errors++;
            diagnostics.push({kind,severity:'error',span:location(sources,loc),
                related:related?.length?location(sources,related[0].location):null});
        },warning(message,loc){diagnostics.push({kind,severity:'warning',span:location(sources,loc),related:null});}};
        lib('lib/compiler/passes/'+name+'.js')(ast,{},session);
        if(session.errors)break;
    }
    return {rules:ast.rules.length,expressions:ast.rules.reduce((n,r)=>n+expressionCount(r.expression),0),
        sources:sources.length,initializers:init,topLevelInitializers:top,diagnostics};
}
function actual(sources){
    if(!probe)return null;
    return JSON.parse(execFileSync(probe,[],{input:JSON.stringify({mode:'check',sources,starts:[]}),encoding:'utf8',maxBuffer:8*1024*1024,timeout:30000}));
}
const manifest=JSON.parse(fs.readFileSync(new URL('../fixtures/peg/wode-grammar-corpus.json',import.meta.url),'utf8'));
const makefiles={postgres:'ad37aa06e229f766c6ae0e698f7f5b283484005a',sqlite:'61c35aeb67e6663f8e013c101ee4441cbd6043c3'};
for(const [dialect,digest] of Object.entries(makefiles)){
    assert.equal(blob(fs.readFileSync(path.resolve(wode,manifest.wode.path_prefix,dialect,'Makefile'))),digest,dialect+' Makefile source order');
}
const profiles=[
    ['postgres-full','postgres',['statements','query','expressions','tokens','ddl-table','ddl-object']],
    ['postgres-query','postgres',['query-entry','query','expressions','tokens']],
    ['sqlite-full','sqlite',['statements','query','expressions','tokens','ddl','write']],
    ['sqlite-query','sqlite',['query-entry','query','expressions','tokens']],
];
function profileSources(dialect,files){
    return files.map(name=>{
        const relative=dialect+'/grammar/'+name+'.peggy';
        const pin=manifest.files.find(f=>f.path===relative);
        assert.ok(pin,relative);
        const raw=fs.readFileSync(path.resolve(wode,manifest.wode.path_prefix,relative));
        assert.equal(blob(raw),pin.git_blob,relative);
        const text=raw.toString('utf8');
        assert.equal(text.length,pin.utf16_units);
        assert.ok(Buffer.from(text).equals(raw));
        return {name:relative,text};
    });
}
function errors(rows){return rows.filter(x=>x.severity==='error');}
const profilesResult=[];
for(const [name,dialect,files] of profiles){
    const sources=profileSources(dialect,files),ref=reference(sources),wood=actual(sources);
    assert.equal(errors(ref.diagnostics).length,0,name+': pinned profile must pass official structural checks');
    if(wood){
        assert.equal(wood.rules,ref.rules,name+': rule count');
        assert.equal(wood.expressions,ref.expressions,name+': expression count');
        assert.equal(wood.sources,ref.sources,name+': source count');
        assert.equal(errors(wood.diagnostics).length,0,name+': Wood structural check errors '+JSON.stringify(wood.diagnostics));
    }
    profilesResult.push({name,files:sources.map(x=>x.name),reference:ref,wood});
}
const controls=[
    {name:'cross-source duplicate',sources:[{name:'a',text:"Same='a'"},{name:'b',text:"Same='雪'"}],kind:'duplicate-rule',exact:true},
    {name:'cross-source missing',sources:[{name:'a',text:"Start=Other"},{name:'b',text:"Other = '雪' missing"}],kind:'undefined-rule',exact:true},
    {name:'cross-source recursion',sources:[{name:'a',text:"Start=Next"},{name:'b',text:"Next=Start / 'x'"}],kind:'left-recursion',exact:false},
    {name:'cross-source nullable repetition',sources:[{name:'a',text:"Start=Empty*"},{name:'b',text:"Empty=''"}],kind:'infinite-repetition',exact:false},
];
const controlResults=controls.map(c=>{
    const ref=reference(c.sources),wood=actual(c.sources);
    assert.equal(errors(ref.diagnostics)[0].kind,c.kind,c.name);
    if(wood){
        assert.equal(errors(wood.diagnostics)[0].kind,c.kind,c.name);
        if(c.exact)assert.deepEqual(errors(wood.diagnostics)[0],errors(ref.diagnostics)[0],c.name);
    }
    return {name:c.name,reference:ref,wood};
});
console.log(JSON.stringify({scope:'pinned structural check passes only; no host code or generated Wode parser executed',probeExecuted:!!probe,
    profiles:profilesResult,controls:controlResults,makefiles},null,2));
