const fs=require("node:fs");
const assert=require("node:assert/strict");
const {performance}=require("node:perf_hooks");
const [mode,corpusFile,grammarFile,wasmFile]=process.argv.slice(2);
const corpus=JSON.parse(fs.readFileSync(corpusFile,"utf8"));
assert.equal(corpus.peggy,"5.1.1");
assert([676,653].includes(corpus.cases.length));
const all=corpus.cases.map(c=>({...c,text:String.fromCharCode(...c.units),startRule:c.start===0?undefined:c.start===1?"nested":c.start===2?"empty":"start"}));
assert.equal(all.filter(c=>c.accepted).length,all.length===676?198:71);
const groups=[all,all.filter(c=>c.accepted),all.filter(c=>!c.accepted)];
function projectedChecksum(v){
    switch(v.kind){
      case "text": return 11+v.units.length+v.units.reduce((a,b)=>a+b,0);
      case "list": return 17+v.items.length+v.items.reduce((a,b)=>a+projectedChecksum(b),0);
      case "null": return 23;
      case "undefined": return 29;
      default: throw Error("unknown capture kind");
    }
}
function checksum(v){
    if(v===undefined)return 29;
    if(v===null)return 23;
    if(typeof v==="string"){let sum=11+v.length;for(let i=0;i<v.length;i++)sum+=v.charCodeAt(i);return sum;}
    if(Array.isArray(v)){let sum=17+v.length;for(const item of v)sum+=checksum(item);return sum;}
    throw Error("unexpected Peggy value");
}
function project(v){
    if(v===undefined)return {kind:"undefined"};
    if(v===null)return {kind:"null"};
    if(typeof v==="string")return {kind:"text",units:Array.from({length:v.length},(_,i)=>v.charCodeAt(i))};
    if(Array.isArray(v))return {kind:"list",items:v.map(project)};
    throw Error("unexpected Peggy value");
}
const totals=groups.map(g=>g.reduce((sum,c)=>sum+(c.accepted?projectedChecksum(c.value):31),0));
const output={runtime:process.versions,mode,samples:[],checksum_per_round:totals,exact_capture_preflight:false};
let run;
if(mode==="js"){
    const peggy=require(process.env.PEGGY_MODULE||"peggy");
    assert.equal(peggy.VERSION,"5.1.1");
    const grammar=fs.readFileSync(grammarFile,"utf8");
    const ast=peggy.parser.parse(grammar);
    const permitted=new Set(["named","choice","sequence","literal","class","rule_ref","group","labeled","text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
    assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
    function check(expr){
        assert(permitted.has(expr.type));
        if(expr.type==="repeated"){if(expr.delimiter)check(expr.delimiter);for(const bound of [expr.min,expr.max])if(bound)assert.equal(bound.type,"constant")}
        if(expr.type==="literal")assert(!expr.ignoreCase);
        for(const child of expr.alternatives||expr.elements||[])check(child);
        if(expr.expression)check(expr.expression);
    }
    for(const r of ast.rules)check(r.expression);
    const opts={allowedStartRules:corpus.allowedStarts};
    const generation=[];
    let parser;
    for(let i=0;i<9;i++){
        const before=performance.now();parser=peggy.generate(grammar,opts);
        const ns=Math.round((performance.now()-before)*1e6);if(i>=2)generation.push(ns);
    }
    output.generation_ns=generation;
    const source=Buffer.from(peggy.generate(grammar,{...opts,output:"source",format:"bare"}));
    output.js_source_bytes=source.length;
    output.js_source_gzip_bytes=require("node:zlib").gzipSync(source).length;
    for(const c of all){
        let accepted=true,v;
        try{v=parser.parse(c.text,c.startRule===undefined?{}:{startRule:c.startRule})}
        catch(e){if(!(e instanceof parser.SyntaxError))throw e;accepted=false}
        assert.equal(accepted,c.accepted);
        if(accepted)assert.deepEqual(project(v),c.value);
    }
    output.exact_capture_preflight=true;
    run=(rounds,g)=>{
        let sum=0;
        for(let i=0;i<rounds;i++)for(const c of groups[g]){
            let accepted=true,v;
            try{v=parser.parse(c.text,c.startRule===undefined?{}:{startRule:c.startRule})}
            catch(e){if(!(e instanceof parser.SyntaxError))throw e;accepted=false}
            if(accepted!==c.accepted)throw Error("unexpected parse result");
            sum+=accepted?checksum(v):31;
        }
        return BigInt(sum);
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
    assert.equal(inst.exports.wood_peg_broader_bench_verify(),1);
    output.exact_capture_preflight=true;
    run=(rounds,g)=>inst.exports.wood_peg_broader_bench_run(rounds,g);
    output._memory=()=>inst.exports.memory?.buffer.byteLength??null;
}else throw Error("mode must be js or wasm");
for(let g=0;g<3;g++)assert.equal(run(1,g),BigInt(totals[g]));
function timed(rounds,g){
    const before=performance.now();const sum=run(rounds,g);
    const ns=Math.round((performance.now()-before)*1e6);
    assert.equal(sum,BigInt(rounds)*BigInt(totals[g]));
    return ns;
}
for(let g=0;g<3;g++){
    let rounds=1;
    while(rounds<65536){const a=timed(rounds,g),b=timed(rounds,g);if(a>=150e6&&b>=150e6)break;rounds*=2;}
    for(let i=0;i<2;i++)timed(rounds,g);
    for(let i=0;i<7;i++)output.samples.push({mode:g,rounds,elapsed_ns:timed(rounds,g),sample:i});
}
if(output._memory){output.wasm_memory_after=output._memory();delete output._memory}
output.memory_usage=process.memoryUsage();output.max_rss_kib=process.resourceUsage?.().maxRSS??null;
console.log(JSON.stringify(output));
