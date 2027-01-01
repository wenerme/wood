const fs=require("node:fs");
const assert=require("node:assert/strict");
const {performance}=require("node:perf_hooks");
const [mode,corpusFile,grammarFile,wasmFile]=process.argv.slice(2);
const preflightOnly=process.argv.includes("--preflight-only");
assert(!preflightOnly||mode==="js","source-only preflight uses trusted Peggy reference only");
const hash=x=>require("node:crypto").createHash("sha256").update(x).digest("hex");
const corpus=JSON.parse(fs.readFileSync(corpusFile,"utf8"));
assert.equal(corpus.peggy,"5.1.1");
const suite=corpusFile.match(/(string|logic|boundary|search-full)-corpus\.json$/)?.[1];
const specs={
 string:{base:475,accepted:283,sha:"27797e169534a9511aa553f87102ead964ca17b509ca70aaa35adcef21e61463"},
 logic:{base:184,accepted:57,sha:"bd61138a7032b998a6e1c08709b7f63c1f0ef37fae4ea696326c583730234060"},
 boundary:{base:216,accepted:94,sha:"4956adaef0c09aa01efc39da6b3ca894d2d635936362230564180c9efd50f8ea",init:"c39897ee06bcfc6e5b9fc3a613a8187445de3ec92c6b706817e9b07fb5693796"},
 "search-full":{base:607,accepted:454,sha:"276b908caf81d5cb0b334cad71a1a99ade464d5e60214b813c7d00219bbbcb28",
   init:"d2c9180bc6300894dc5f40d83ee7a9c1fc86efe397eb6800974f69edbf91d657",
   corpus:"510fde5dd328f5328befce72b69921cc59a40bc79bfae43fd2a1cc311c71c5a4"}
};
const spec=specs[suite];assert(spec);
if(spec.corpus)assert.equal(hash(fs.readFileSync(corpusFile)),spec.corpus);
const all=corpus.cases.map(c=>({...c,text:String.fromCharCode(...c.units),startRule:corpus.allowedStarts[c.start]}));
const base=all.slice(0,spec.base),extended=all.slice(spec.base);
assert.equal(base.length,spec.base);assert.equal(base.filter(c=>c.accepted).length,spec.accepted);
assert.equal(extended.length,suite==="string"?18:0);
const threshold=suite==="string"?3:8;
const groups=[base,base.filter(c=>c.accepted),base.filter(c=>!c.accepted),
  base.filter(c=>c.units.length<=threshold),base.filter(c=>c.units.length>threshold)];
if(extended.length)groups.push(extended.filter(c=>c.accepted),extended.filter(c=>!c.accepted));
if(suite==="search-full"){
  const main=base.filter(c=>c.start===0), goldens=corpus.upstreamGoldens.indices;
  assert.equal(goldens.length,30);assert.equal(new Set(goldens).size,30);
  assert(goldens.every(i=>base[i]&&base[i].start===0&&base[i].accepted));
  assert(main.every(c=>c.accepted));
  groups.push(main,[...goldens].sort((a,b)=>a-b).map(i=>base[i]));
}
function normalize(v,validate=true){
  if(v&&typeof v==="object"&&!Array.isArray(v)){
    if(suite==="search-full"){
      // Exactly the fixture's normalized Search shape. Strict checks run
      // before timing; measured normalization still preserves all flags.
      if(v.type==="keyword"){
        const keys=["type","value"],flags=[];
        if(validate)assert.equal(typeof v.value,"string");
        for(const flag of ["negative","exact"])if(Object.hasOwn(v,flag)){
          if(validate)assert.equal(v[flag],true);
          keys.push(flag);flags.push(flag);
        }
        if(validate)assert.deepEqual(Object.keys(v).sort(),keys.sort());
        return ["keyword",v.value,flags];
      }
      if(v.type==="logical"){
        if(validate){assert.deepEqual(Object.keys(v).sort(),["operator","type","value"]);
          assert(["or","and"].includes(v.operator)&&Array.isArray(v.value)&&v.value.length>1);}
        return ["logical",v.operator,v.value.map(x=>normalize(x,validate))];
      }
      if(validate)assert.deepEqual(Object.keys(v).sort(),["type","value"]);
      if(v.type==="comment"){
        if(validate)assert.equal(typeof v.value,"string");return ["comment",v.value];
      }
      if(v.type==="parentheses"){
        if(validate)assert(Array.isArray(v.value)&&v.value.length>0);
        return ["parentheses",v.value.map(x=>normalize(x,validate))];
      }
      assert.equal(v.type,"not");return ["not",normalize(v.value,validate)];
    }
    if(suite==="logic"){
      if(validate){assert.deepEqual(Object.keys(v).sort(),["operator","type","value"]);
        assert.equal(v.type,"logical");assert(["or","and"].includes(v.operator));assert(Array.isArray(v.value)&&v.value.length>1);}
      return ["logical",v.operator,v.value.map(x=>normalize(x,validate))];
    }
    if(validate){assert.equal(suite,"boundary");assert.deepEqual(Object.keys(v).sort(),["type","value"]);
      assert(["keyword","parentheses"].includes(v.type));assert.equal(typeof v.value,"string");}
    return [v.type,v.value];
  }
  if(Array.isArray(v))return v.map(x=>normalize(x,validate));
  return v;
}
function projectedChecksum(v){
    switch(v.kind){
      case "text": return 11+v.units.length+v.units.reduce((a,b)=>a+b,0);
      case "list": return 17+v.items.length+v.items.reduce((a,b)=>a+projectedChecksum(b),0);
      case "integer": return 37+v.value;
      case "null": return 23;
      case "undefined": return 29;
      default: throw Error("unknown capture kind");
    }
}
function checksum(v){
    if(v===undefined)return 29;
    if(v===null)return 23;
    if(typeof v==="number"){assert(Number.isSafeInteger(v)&&v>=0);return 37+v;}
    if(typeof v==="string"){let sum=11+v.length;for(let i=0;i<v.length;i++)sum+=v.charCodeAt(i);return sum;}
    if(Array.isArray(v)){let sum=17+v.length;for(const item of v)sum+=checksum(item);return sum;}
    throw Error("unexpected Peggy value");
}
function project(v){
    if(v===undefined)return {kind:"undefined"};
    if(v===null)return {kind:"null"};
    if(typeof v==="number")return {kind:"integer",value:v};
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
    // Only exact reviewed source and reference helper from tracked fixtures.
    // Never execute source supplied by the caller, regardless of AST shape.
    let grammar=fs.readFileSync(grammarFile,"utf8");
    assert.equal(hash(grammar),spec.sha);
    if(spec.init){
      const init=fs.readFileSync(require("node:path").join(require("node:path").dirname(grammarFile),"reference_init.peggy"),"utf8");
      assert.equal(hash(init),spec.init);grammar=init+grammar;
    }
    const ast=peggy.parser.parse(grammar);
    const permitted=new Set(["named","action","semantic_and","semantic_not","choice","sequence","literal","class","rule_ref","group","labeled","text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated"]);
    assert.equal(Boolean(ast.initializer),Boolean(spec.init));assert.equal(ast.topLevelInitializer,null);assert.equal(ast.imports.length,0);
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
    if(preflightOnly)parser=peggy.generate(grammar,opts);
    else{
      for(let i=0;i<9;i++){
        const before=performance.now();parser=peggy.generate(grammar,opts);
        const ns=Math.round((performance.now()-before)*1e6);if(i>=2)generation.push(ns);
      }
      output.generation_ns=generation;
      const source=Buffer.from(peggy.generate(grammar,{...opts,output:"source",format:"bare"}));
      output.js_source_bytes=source.length;
      output.js_source_gzip_bytes=require("node:zlib").gzipSync(source).length;
    }
    for(const c of all){
        let accepted=true,v;
        try{v=parser.parse(c.text,c.startRule===undefined?{}:{startRule:c.startRule})}
        catch(e){if(!(e instanceof parser.SyntaxError))throw e;accepted=false}
        assert.equal(accepted,c.accepted);
        if(accepted)assert.deepEqual(project(normalize(v)),c.value);
    }
    output.exact_capture_preflight=true;
    run=(rounds,g)=>{
        let sum=0;
        for(let i=0;i<rounds;i++)for(const c of groups[g]){
            let accepted=true,v;
            try{v=parser.parse(c.text,c.startRule===undefined?{}:{startRule:c.startRule})}
            catch(e){if(!(e instanceof parser.SyntaxError))throw e;accepted=false}
            if(accepted!==c.accepted)throw Error("unexpected parse result");
            sum+=accepted?checksum(normalize(v,false)):31;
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
for(let g=0;g<groups.length;g++)assert.equal(run(1,g),BigInt(totals[g]));
if(!preflightOnly){
function timed(rounds,g){
    const before=performance.now();const sum=run(rounds,g);
    const ns=Math.round((performance.now()-before)*1e6);
    assert.equal(sum,BigInt(rounds)*BigInt(totals[g]));
    return ns;
}
for(let g=0;g<groups.length;g++){
    let rounds=1;
    while(rounds<65536){const a=timed(rounds,g),b=timed(rounds,g);if(a>=100e6&&b>=100e6)break;rounds*=2;}
    for(let i=0;i<2;i++)timed(rounds,g);
    for(let i=0;i<7;i++)output.samples.push({mode:g,rounds,elapsed_ns:timed(rounds,g),sample:i});
}
}
if(output._memory){output.wasm_memory_after=output._memory();delete output._memory}
output.memory_usage=process.memoryUsage();output.max_rss_kib=process.resourceUsage?.().maxRSS??null;
console.log(JSON.stringify(output));
