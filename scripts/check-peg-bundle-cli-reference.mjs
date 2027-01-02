// Development-only CLI verification against pinned source-bundle AST checks.
// No embedded grammar code, imports, generated parsers or arbitrary files are executed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';

const [woodyArg,wodeArg,peggyArg]=process.argv.slice(2);
if(!woodyArg||!wodeArg||!peggyArg||process.argv.length!==5){
    throw new Error('Usage: node scripts/check-peg-bundle-cli-reference.mjs WOODY_BINARY WODE_CHECKOUT PEGGY_5_1_1_CHECKOUT');
}
const woody=path.resolve(woodyArg),wode=path.resolve(wodeArg),peggy=path.resolve(peggyArg);
const root=fileURLToPath(new URL('../',import.meta.url));
const oracle=fileURLToPath(new URL('./check-peg-bundle-reference.mjs',import.meta.url));
const reference=JSON.parse(execFileSync(process.execPath,[oracle,'-',wode,peggy],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024}));
assert.equal(reference.probeExecuted,false);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'fixtures/peg/wode-grammar-corpus.json'),'utf8'));
const fixture=JSON.parse(fs.readFileSync(path.join(root,'tools/peg-bundle/receipts/fixture.json'),'utf8'));
const expectedGenerated=fs.readFileSync(path.join(root,'examples/peg-bundle-generated/generated.blood'),'utf8');
const originalHash=createHash('sha256').update(expectedGenerated).digest('hex');
assert.equal(originalHash,fixture.source_sha256['examples/peg-bundle-generated/generated.blood']);

function run(args){
    const result=spawnSync(woody,['peg','bundle',...args],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
    if(result.error)throw result.error;
    assert.equal(result.signal,null);
    return result;
}
function stderrRows(result){
    return result.stderr.trim().split('\n').filter(Boolean).map(x=>JSON.parse(x));
}
const profileResults=[];
for(const p of reference.profiles){
    const files=p.files.map(f=>path.resolve(wode,manifest.wode.path_prefix,f));
    const actual=run(['check',...files]);
    assert.equal(actual.status,0,p.name+': '+actual.stderr);
    const stdout=JSON.parse(actual.stdout);
    assert.deepEqual(stdout,{ok:true,validation:'bundle-local-semantic-subset',source_count:p.reference.sources,rule_count:p.reference.rules,expression_count:p.reference.expressions});
    const diagnostics=stderrRows(actual);
    assert.equal(diagnostics.filter(x=>x.severity==='semantic-error').length,0,p.name);
    profileResults.push({profile:p.name,stdout,diagnostics});
}
const controls=[
    {name:'cross-source duplicate',sources:[{name:'a',text:"Same='a'"},{name:'b',text:"Same='雪'"}],kind:'duplicate-rule',exact:true},
    {name:'cross-source missing',sources:[{name:'a',text:"Start=Other"},{name:'b',text:"Other = '雪' missing"}],kind:'undefined-rule',exact:true},
    {name:'cross-source recursion',sources:[{name:'a',text:"Start=Next"},{name:'b',text:"Next=Start / 'x'"}],kind:'left-recursion',exact:false},
    {name:'cross-source nullable repetition',sources:[{name:'a',text:"Start=Empty*"},{name:'b',text:"Empty=''"}],kind:'infinite-repetition',exact:false},
];
const work=fs.mkdtempSync(path.join(os.tmpdir(),'wood-peg-bundle-cli.'));
const controlsResult=[];
const negativeResults=[];
try{
    for(let i=0;i<controls.length;i++){
        const c=controls[i],dir=path.join(work,'case-'+i);
        fs.mkdirSync(dir);
        const files=c.sources.map(s=>{const f=path.join(dir,s.name);fs.writeFileSync(f,s.text);return f;});
        const actual=run(['check',...files]);
        assert.equal(actual.status,2,c.name);
        assert.equal(actual.stdout,'',c.name);
        const d=stderrRows(actual).find(x=>x.severity==='semantic-error');
        assert.ok(d,c.name);assert.equal(d.kind,c.kind,c.name);
        const ref=reference.controls.find(x=>x.name===c.name).reference.diagnostics.find(x=>x.severity==='error');
        assert.equal(d.span_unit,'utf8_byte');
        if(c.exact){
            assert.equal(d.source,files[ref.span.source_index],c.name+': primary source');
            assert.deepEqual(d.span,{start:ref.span.start,end:ref.span.end},c.name+': primary span');
            if(ref.related){
                assert.equal(d.related_source,files[ref.related.source_index],c.name+': related source');
                assert.deepEqual(d.related,{start:ref.related.start,end:ref.related.end},c.name+': related span');
                assert.equal(d.related_span_unit,'utf8_byte');
            }
        }
        const stable={...d,source:files.includes(d.source)?path.basename(d.source):d.source};
        if(stable.related_source)stable.related_source=path.basename(stable.related_source);
        controlsResult.push({name:c.name,diagnostic:stable});
    }
    const generatedDir=path.join(work,'generated');fs.mkdirSync(generatedDir);
    const inputFiles=fixture.sources.map(source=>{
        const f=path.join(generatedDir,source.name);fs.writeFileSync(f,source.text);return f;
    });
    const actual=run(['generate','--target','blood','--namespace-name','wood.examples.peg_bundle_generated','--capture',
        ...fixture.starts.flatMap(start=>['--start-rule',start]),...inputFiles]);
    assert.equal(actual.status,0,actual.stderr);
    assert.equal(actual.stderr,'');
    assert.equal(actual.stdout,expectedGenerated,'CLI-generated source must equal independently verified standalone fixture');

    const negatives=[
        {name:'host initializer',args:['generate'],sources:[{name:'entry.peggy',text:'Start=Next'},{name:'rule.peggy',text:"{const x=1;}\nNext='x'"}],kind:'unsupported',source:1},
        {name:'host action',args:['generate'],sources:[{name:'entry.peggy',text:'Start=Next'},{name:'rule.peggy',text:"Next='x' { throw new Error('never'); }"}],kind:'unsupported',source:1},
        {name:'grammar import',args:['check'],sources:[{name:'entry.peggy',text:"import 'never-read.js'\nStart='x'"}],kind:'unsupported',source:0},
        {name:'independent file syntax',args:['check'],sources:[{name:'entry.peggy',text:"Start='x' /"},{name:'rule.peggy',text:"Next='y'"}],kind:'syntax',source:0},
    ];
    for(let i=0;i<negatives.length;i++){
        const n=negatives[i],dir=path.join(work,'negative-'+i);fs.mkdirSync(dir);
        const files=n.sources.map(s=>{const f=path.join(dir,s.name);fs.writeFileSync(f,s.text);return f;});
        const result=run([...n.args,...files]);
        assert.equal(result.status,2,n.name);assert.equal(result.stdout,'',n.name);
        const rows=stderrRows(result);assert.equal(rows.length,1,n.name);
        assert.equal(rows[0].kind,n.kind,n.name);
        assert.equal(rows[0].source,files[n.source],n.name);
        negativeResults.push({name:n.name,kind:rows[0].kind,source:path.basename(rows[0].source)});
    }
    const link=path.join(work,'linked.peggy');fs.symlinkSync(inputFiles[0],link);
    for(const n of [
        {name:'nofollow final symlink',args:['check',link],kind:'input'},
        {name:'duplicate explicit path',args:['check',inputFiles[0],inputFiles[0]],kind:'duplicate-source'},
        {name:'bundle stdin refusal',args:['check','--','-'],kind:'input'},
        {name:'unsupported target before file read',args:['generate','--target','js',path.join(work,'never-existing.peggy')],kind:'unsupported'},
    ]){
        const result=run(n.args);assert.equal(result.status,2,n.name);assert.equal(result.stdout,'',n.name);
        const rows=stderrRows(result);assert.equal(rows.length,1,n.name);assert.equal(rows[0].kind,n.kind,n.name);
        negativeResults.push({name:n.name,kind:rows[0].kind});
    }
    console.log(JSON.stringify({scope:'Woody explicit ordered bundle CLI, no embedded host execution',profiles:profileResults,
        diagnostics:controlsResult,negativeControls:negativeResults,generatedSourceSha256:originalHash,generatedSourceExact:true},null,2));
}finally{
    fs.rmSync(work,{recursive:true,force:true});
}
