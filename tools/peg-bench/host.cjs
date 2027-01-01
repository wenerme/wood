const fs=require("node:fs");
const assert=require("node:assert/strict");
const {performance}=require("node:perf_hooks");
const [mode,corpusFile,grammarFile,wasmFile]=process.argv.slice(2);
const corpus=JSON.parse(fs.readFileSync(corpusFile,"utf8"));
assert.equal(corpus.version,"5.1.1");
assert.equal(corpus.cases.length,434);
const all=corpus.cases.map(c=>({...c,text:String.fromCharCode(...c.units),startRule:c.start===0?undefined:c.start===1?"start":"nested"}));
assert.equal(all.filter(c=>c.ok).length,30);
const groups=[all,all.filter(c=>c.ok)];
const output={runtime:process.versions,mode,samples:[]};
let run;
if(mode==="js"){
    const peggy=require(process.env.PEGGY_MODULE||"peggy");
    assert.equal(peggy.VERSION,"5.1.1");
    const grammar=fs.readFileSync(grammarFile,"utf8");
    const ast=peggy.parser.parse(grammar);
    const permitted=new Set(["choice","sequence","literal","rule_ref","group","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
    assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
    function check(expr){
        assert(permitted.has(expr.type));
        if(expr.type==="repeated"){assert(!expr.delimiter);for(const bound of [expr.min,expr.max])if(bound)assert.equal(bound.type,"constant")}
        if(expr.type==="literal")assert(!expr.ignoreCase);
        for(const child of expr.alternatives||expr.elements||[])check(child);
        if(expr.expression)check(expr.expression);
    }
    for(const r of ast.rules)check(r.expression);
    const opts={allowedStartRules:corpus.allowedStarts};
    const generation=[];
    let parser;
    for(let i=0;i<9;i++){
        const before=performance.now();
        parser=peggy.generate(grammar,opts);
        const ns=Math.round((performance.now()-before)*1e6);
        if(i>=2)generation.push(ns);
    }
    output.generation_ns=generation;
    const source=Buffer.from(peggy.generate(grammar,{...opts,output:"source",format:"bare"}));
    output.js_source_bytes=source.length;
    output.js_source_gzip_bytes=require("node:zlib").gzipSync(source).length;
    run=(rounds,g)=>{
        let count=0;
        for(let i=0;i<rounds;i++)for(const c of groups[g]){
            let ok;
            try{parser.parse(c.text,c.startRule===undefined?{}:{startRule:c.startRule});ok=true}
            catch(e){if(!(e instanceof parser.SyntaxError))throw e;ok=false}
            if(ok!==c.ok)throw new Error("recognition mismatch");
            if(ok)count++;
        }
        return BigInt(count);
    };
}else if(mode==="wasm"){
    const bytes=fs.readFileSync(wasmFile);
    const before=performance.now();
    const module=new WebAssembly.Module(bytes);
    assert.deepEqual(WebAssembly.Module.imports(module),[]);
    const inst=new WebAssembly.Instance(module,{});
    output.instantiate_ns=Math.round((performance.now()-before)*1e6);
    output.wasm_bytes=bytes.length;
    output.wasm_memory_before=inst.exports.memory?.buffer.byteLength??null;
    run=(rounds,g)=>inst.exports.wood_peg_bench_run(rounds,g);
    output._memory=()=>inst.exports.memory?.buffer.byteLength??null;
}else throw Error("mode must be js or wasm");
assert.equal(run(1,0),30n);
assert.equal(run(1,1),30n);
function timed(rounds,g){
    const before=performance.now();
    const count=run(rounds,g);
    const ns=Math.round((performance.now()-before)*1e6);
    assert.equal(count,BigInt(rounds)*30n);
    return ns;
}
for(let g=0;g<2;g++){
    let rounds=1;
    while(rounds<65536 && timed(rounds,g)<150e6)rounds*=2;
    for(let i=0;i<2;i++)timed(rounds,g);
    for(let i=0;i<7;i++)output.samples.push({mode:g,rounds,elapsed_ns:timed(rounds,g),sample:i});
}
if(output._memory){output.wasm_memory_after=output._memory();delete output._memory}
output.memory_usage=process.memoryUsage();
output.max_rss_kib=process.resourceUsage?.().maxRSS??null;
console.log(JSON.stringify(output));
