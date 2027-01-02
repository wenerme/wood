'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {performance}=require('node:perf_hooks');
const [kind,root,wasm,...flags]=process.argv.slice(2);
assert(['js','wasm'].includes(kind)&&root);
assert(flags.every(x=>['--time','--time-reverse'].includes(x))&&flags.length<=1);
const reverse=flags[0]==='--time-reverse',timed=flags.length===1;
const read=p=>fs.readFileSync(path.join(root,p));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const checked=(p,h)=>{const b=read(p);assert.equal(digest(b),h,p);return b;};
const fixture=checked('tools/peg-wode-bench/miniquery-main-corpus.json','6fa80e4a863950882d18c3ec2b8d2ff0d34cdef559a5e71e54d2d4b103aaed36');
const rows=JSON.parse(fixture).cases.map((c,index)=>({...c,index,text:String.fromCharCode(...c.units)}));
const golden=new Set(JSON.parse(fixture).upstreamGoldens.indices);
const utf8=c=>Buffer.from(c.text,'utf8').toString('utf8')===c.text;
const groups=[
 rows.filter(c=>c.index<283&&c.accepted),rows.filter(c=>c.index<283&&!c.accepted),
 rows.filter(c=>golden.has(c.index)),rows.filter(c=>c.benchmarkGroup==='realistic_main'),
 rows.filter(c=>c.benchmarkGroup==='long_accepted'),rows.filter(c=>c.benchmarkGroup==='late_rejected'),
 rows.filter(c=>c.index<283&&c.accepted&&utf8(c)),rows.filter(c=>c.index<283&&c.accepted&&!utf8(c))
];
assert.deepEqual(groups.map(g=>g.length),[242,41,48,6,6,6,240,2]);assert.equal(rows.length,301);
function expectedValue(v){
 switch(v.kind){
  case 'text':return 11+v.units.length+v.units.reduce((a,b)=>a+b,0);
  case 'list':return 17+v.items.length+v.items.reduce((a,b)=>a+expectedValue(b),0);
  case 'integer':return 37+v.value;
  case 'null':return 23;
  case 'undefined':return 29;
  default:throw Error('unknown value');
 }
}
function checksum(v){
 if(v===undefined)return 29;
 if(v===null)return 23;
 if(typeof v==='number'){assert(Number.isSafeInteger(v)&&v>=0);return 37+v;}
 if(typeof v==='string'){let n=11+v.length;for(let i=0;i<v.length;i++)n+=v.charCodeAt(i);return n;}
 if(Array.isArray(v))return 17+v.length+v.reduce((sum,x)=>sum+checksum(x),0);
 throw Error('bad normalized result');
}
const expected=(g,m)=>groups[g].reduce((sum,c)=>sum+(m<3?Number(c.accepted):c.accepted?expectedValue(c.value):31),0);
let run,modes,artifact;
if(kind==='js'){
 const peggy=require(process.env.PEGGY_MODULE||'peggy');assert.equal(peggy.VERSION,'5.1.1');
 const grammar=checked('tools/peg-wode-miniquery-main/capture.peggy','278babe271262218ab43b8af98f89db77285fe09179163b75de6e6774e4e37ff');
 const init=checked('tools/peg-wode-miniquery-main/reference_init.peggy','4d5aa863c6f5251d9b1b9ab14fb2867b665efe8169083ce8dc286b1b609c822d');
 checked('tools/peg-wode-bench/miniquery-main-normalize.cjs','8e654fe04ed688409cc228975209f45a6e904133bbe49d676c2c92bda02f7a83');
 const {normalize,project}=require(path.join(path.resolve(root),'tools/peg-wode-bench/miniquery-main-normalize.cjs'));
 const parser=peggy.generate(init.toString()+'\n'+grammar.toString(),{allowedStartRules:['Main']});
 function parse(c){
   try{return {accepted:true,value:parser.parse(c.text)};}
   catch(e){if(!(e instanceof parser.SyntaxError))throw e;return {accepted:false};}
 }
 for(const c of rows){
   const r=parse(c);assert.equal(r.accepted,c.accepted);
   if(r.accepted)assert.deepEqual(project(normalize(r.value,true)),c.value);
 }
 modes=[1,3];artifact={grammar:digest(grammar),initializer:digest(init),runtime:'Peggy 5.1.1'};
 run=(rounds,g,m)=>{
   let sum=0;const selected=groups[g].slice();
   for(let i=0;i<rounds;i++)for(const c of selected){
     const r=parse(c);assert.equal(r.accepted,c.accepted);
     if(m===1){sum+=Number(r.accepted);continue;}
     const value=r.accepted?checksum(normalize(r.value,false)):31;
     assert.equal(value,c.accepted?expectedValue(c.value):31);sum+=value;
   }
   return sum;
 };
}else{
 const bytes=fs.readFileSync(wasm);const module=new WebAssembly.Module(bytes);
 assert.deepEqual(WebAssembly.Module.imports(module),[]);
 const guest=new WebAssembly.Instance(module,{}).exports;
 assert.equal(guest.wood_miniquery_compare_verify(),1);
 modes=[0,1,2,3,4];artifact={wasm_sha256:digest(bytes),wasm_bytes:bytes.length,imports:[]};
 for(let g=0;g<8;g++){
   assert.equal(guest.wood_miniquery_compare_count(g),BigInt(groups[g].length));
   for(const m of modes)assert.equal(guest.wood_miniquery_compare_expected(g,m),BigInt(expected(g,m)));
 }
 run=(r,g,m)=>{const n=guest.wood_miniquery_compare_run(r,g,m);assert(n>=0n&&n<=BigInt(Number.MAX_SAFE_INTEGER));return Number(n);};
}
for(let g=0;g<8;g++)for(const m of modes)assert.equal(run(1,g,m),expected(g,m));
console.log(JSON.stringify({preflight:true,kind,versions:process.versions,fixture_sha256:digest(fixture),artifact,counts:groups.map(g=>g.length),modes}));
if(timed){
 const gs=reverse?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
 if(reverse)modes.reverse();
 for(const group of gs)for(const mode of modes){
   const target=expected(group,mode);
   const once=rounds=>{const start=performance.now();const sum=run(rounds,group,mode);const ns=Math.round((performance.now()-start)*1e6);assert.equal(sum,target*rounds);return ns;};
   let rounds=1;
   while(true){const a=once(rounds),b=once(rounds);if((a>=100000000&&b>=100000000)||rounds>=65536)break;rounds*=2;}
   for(let i=0;i<9;i++){const elapsed_ns=once(rounds);if(i>=2)console.log(JSON.stringify({group,mode,cases:groups[group].length,rounds,elapsed_ns,sample:i-2,checksum_per_round:target}));}
 }
}
