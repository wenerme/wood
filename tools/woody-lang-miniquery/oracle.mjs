// End-to-end developer CLI gate. No arbitrary host grammar evaluation:
// imports the exact pinned Wode generated parser and formatter, reuses the
// independently pinned shared-value corpus. Does not change tracked files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,existsSync,writeFileSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
const [woodyArg,wodeArg,receiptPath]=process.argv.slice(2);
assert(woodyArg&&wodeArg,'Usage: node oracle.mjs WOODY WODE [receipt.json]');
const woody=resolve(woodyArg),wode=resolve(wodeArg),root=resolve(wode,'packages/wener-miniquery');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(...args)=>execFileSync('git',['-C',wode,...args],{encoding:'utf8'}).trim();
const sha=b=>createHash('sha256').update(b).digest('hex');
assert.equal(git('rev-parse','HEAD'),revision);
for(const [path,blob] of Object.entries({'src/ast/parser.js':'091805a9dbab608335c9ed7321c73871e5195cd3','src/ast/formatQuery.ts':'74d4762dc0098c40872c61ebe8a41e29609159bf','src/ast/queryText.ts':'bdaa29077d1228f73d6fb9b09f00ad396213ffa3'})){
 const b=readFileSync(resolve(root,path));assert.equal(git('rev-parse',revision+':packages/wener-miniquery/'+path),blob);assert.equal(createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),blob);
}
registerHooks({resolve(specifier,context,nextResolve){
 if(context.parentURL?.startsWith(pathToFileURL(root).href+'/')&&specifier.startsWith('.')){
 const base=resolve(dirname(fileURLToPath(context.parentURL)),specifier);
 for(const path of [base+'.ts',resolve(base,'index.ts')])if(existsSync(path))return nextResolve(pathToFileURL(path).href,context)
 }return nextResolve(specifier,context)
}});
const {parse}=await import(pathToFileURL(resolve(root,'src/ast/parser.js')).href);
const {formatQuery}=await import(pathToFileURL(resolve(root,'src/ast/formatQuery.ts')).href);
const dir=dirname(fileURLToPath(import.meta.url));
const mainRaw=readFileSync(resolve(dir,'../peg-wode-miniquery-main/corpus.json')),main=JSON.parse(mainRaw);
const valueRaw=readFileSync(resolve(dir,'../miniquery-shared-value/cases.json')),values=JSON.parse(valueRaw);
assert.equal(main.peggy,'5.1.1');assert.equal(values.revision,revision);
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const bits=n=>{const b=new DataView(new ArrayBuffer(8));b.setFloat64(0,n,false);return b.getBigUint64(0,false).toString()};
const literal=v=>v===null?{kind:'null',value:null}:typeof v==='number'?{kind:'number',bits:bits(v),value:Number.isFinite(v)?v:null}:typeof v==='boolean'?{kind:'bool',value:v}:{kind:'text',value:v.isWellFormed()?{utf8:v}:{utf16:units(v)}};
function ast(v){switch(v.type){
 case 'literal':return {kind:'literal',literal:literal(v.value)};
 case 'ref':return {kind:'ref',segments:v.value};
 case 'list':return {kind:'list',items:v.items.map(ast)};
 case 'func':return {kind:'function',name:v.name,args:v.args.map(ast)};
 case 'compare':case 'binary':return {kind:v.type,op:v.op,left:ast(v.left),right:ast(v.right)};
 case 'logic':return {kind:'logic',op:v.op,items:v.exprs.map(ast)};
 case 'unary':return {kind:'unary',op:v.op,operand:ast(v.expr)};
 case 'case':return {kind:'case',condition:v.condition==null?null:ast(v.condition),clauses:v.cases.map(c=>({when:ast(c.when),then:ast(c.then)})),otherwise:v.else===undefined?null:ast(v.else)};
 default:throw Error('unexpected Wode node '+v.type)
}}
let earlyStdinPipeClosures=0;
function run(args,input='',expectedEarlyStage=null){
 const r=spawnSync(woody,['lang','miniquery',...args],{input,encoding:'utf8',maxBuffer:8*1024*1024});
 // Expected preflight/parse/lower/compile refusals intentionally do not
 // consume the record stream. Node may report a pipe-write race even
 // when the child has exited normally with its complete diagnostic.
 // Never accept EPIPE as success or invent the missing child diagnostic.
 const earlyPipe=expectedEarlyStage!==null&&r.error?.code==='EPIPE'&&r.status===2&&r.signal===null&&r.stdout==='';
 if(r.error&&!earlyPipe)throw r.error;assert.equal(r.signal,null);
 if(r.status===0){assert.equal(r.stderr,'',JSON.stringify(args));return {ok:true,out:r.stdout}}
 assert.equal(r.status,2,JSON.stringify({args,status:r.status,stderr:r.stderr}));assert.equal(r.stdout,'');
 const error=JSON.parse(r.stderr);assert.equal(error.format,'wood.query.diagnostic/1');
 if(earlyPipe){
  assert.equal(error.stage,expectedEarlyStage,JSON.stringify({args,error}));
  earlyStdinPipeClosures++;
 }
 return {ok:false,stage:error.stage,message:error.message}
}
const counters={mainTotal:0,mainTypedExact:0,mainSyntaxRejected:0,transportUnrepresentable:0,formatExact:0,formatSemanticEquivalent:0,formatRefused:0,formatArgNul:0,stdinFormatExact:0,stdinFormatNul:0,stdinFormatArgParity:0,stdinInputControls:0,legacyStdinControls:0,legacyFmtAccepted:0,legacyFmtRejected:0,valueCases:0,scalarPassed:0,predicatePassed:0};
const differences=[];
for(const c of main.cases.filter(c=>c.start===0)){
 counters.mainTotal++;
 const s=String.fromCharCode(...c.units);
 let expected=null;try{expected=parse(s)}catch(e){assert.equal(e.name,'SyntaxError')}
 assert.equal(expected!==null,c.expected.ok);
 if(!s.isWellFormed()){counters.transportUnrepresentable++;continue}
 const a=run(['parse','--stdin'],s);
 if(expected===null){assert.ok(!a.ok&&a.stage==='parse'&&a.message.includes('NoMatch'),JSON.stringify({s,a}));counters.mainSyntaxRejected++}
 else{
  assert.ok(a.ok,JSON.stringify({s,a}));assert.deepEqual(JSON.parse(a.out),{format:'wood.miniquery.ast/1',expr:ast(expected)},JSON.stringify(s));counters.mainTypedExact++;
  const hasNul=s.includes('\0');
  if(hasNul)counters.formatArgNul++;
  // NUL is valid Wode string input but cannot pass through OS argv.
  const f=hasNul?run(['fmt','--frontend','generated','--stdin'],s):run(['fmt','--frontend','generated','--',s]);let expectedText;try{expectedText=formatQuery(expected)}catch{}
  if(expectedText===undefined){assert.ok(!f.ok&&f.stage==='format',JSON.stringify({s,f}));counters.formatRefused++}
  else{
   assert.ok(f.ok,JSON.stringify({s,f,expectedText}));
   const formatted=f.out.slice(0,-1);assert.deepEqual(ast(parse(formatted)),ast(expected),JSON.stringify(s));
   if(formatted===expectedText)counters.formatExact++;
   else{counters.formatSemanticEquivalent++;differences.push({kind:'formatter-spelling',input:s,wode:expectedText,generated:formatted})}
  }
 }
 if(!s.includes('\0')){
  const old=run(['fmt','--frontend','legacy','--',s]);
  if(old.ok)counters.legacyFmtAccepted++;else counters.legacyFmtRejected++;
  if(old.ok!==(expected!==null))differences.push({kind:'legacy-format-admission',input:s,legacy:old,wodeParse:expected!==null});
 }
}
// Actual stdin transport closes a compatibility gap without changing the
// grammar, formatter or legacy default. These are Wode expressions with
// raw NUL/newline/backslash/Unicode literal contents or ordinary syntax.
const stdinFormats=[
 'name="a\0b"','"x\0雪😀"','\'a"b\0c\'','name="a\'b\0c"',
 "name='one\n two'",'name="one\r\ntwo"','name="e\u0301\u2028😀"','name="C:\\tmp"',
 ' 1+2*3 ','CASE WHEN a > 0 THEN 1 ELSE 0 END','-0','a in [b,null,]',
 'NOT a=1','a=""',' a <> -0 ',
];
for(const source of stdinFormats){
 const expected=parse(source),formatted=formatQuery(expected);
 const actual=run(['fmt','--frontend','generated','--stdin'],source);
 assert.deepEqual(actual,{ok:true,out:formatted+'\n'},JSON.stringify(source));
 assert.deepEqual(ast(parse(actual.out.slice(0,-1))),ast(expected),JSON.stringify(source));
 counters.stdinFormatExact++;
 if(source.includes('\0'))counters.stdinFormatNul++;
 else{
  assert.deepEqual(actual,run(['fmt','--frontend','generated','--',source]),JSON.stringify(source));
  counters.stdinFormatArgParity++;
 }
}
const stdinInputControls=[
 {args:['fmt','--frontend','generated','--stdin','a=1'],input:'ignored',stage:'input',message:'provide exactly one of positional query and --stdin'},
 {args:['fmt','--frontend','generated'],input:'ignored',stage:'input',message:'provide a positional query or --stdin'},
 {args:['fmt','--frontend','nope','--stdin'],input:'ignored',stage:'option',message:'frontend must be legacy or generated'},
 {args:['fmt','--frontend','generated','--stdin'],input:Buffer.from([0xc0,0xaf]),stage:'input',message:'query input must be UTF-8'},
 {args:['fmt','--frontend','generated','--stdin'],input:Buffer.alloc(1048577,0x61),stage:'input',message:'query input exceeds 1 MiB'},
];
for(const {args,input,stage,message} of stdinInputControls){
 assert.deepEqual(run(args,input,stage),{ok:false,stage,message});
 counters.stdinInputControls++;
}
for(const source of ['','a ILIKE "x"']){
 assert.throws(()=>parse(source),e=>e.name==='SyntaxError');
 const r=run(['fmt','--frontend','generated','--stdin'],source);
 assert.ok(!r.ok&&r.stage==='parse'&&r.message.includes('NoMatch'),JSON.stringify(r));
 counters.stdinInputControls++;
}
const legacyStdinSource=' age==+018.0 ';
const legacyStdin=run(['fmt','--stdin'],legacyStdinSource);
assert.deepEqual(legacyStdin,run(['fmt',legacyStdinSource]));
assert.deepEqual(legacyStdin,run(['fmt','--frontend','legacy','--stdin'],legacyStdinSource));
counters.legacyStdinControls+=2;
const legacyArithmetic=run(['fmt','--stdin'],'1+2*3');
assert.ok(!legacyArithmetic.ok&&legacyArithmetic.stage==='parse'&&legacyArithmetic.message.includes('arithmetic'));
counters.legacyStdinControls++;
// Preserve signed zero in record JSON; JSON.stringify alone folds it to zero.
function json(v){if(typeof v==='number'&&Object.is(v,-0))return '-0';if(v===null||typeof v!=='object')return JSON.stringify(v);if(Array.isArray(v))return '['+v.map(json).join(',')+']';return '{'+Object.entries(v).map(([k,x])=>JSON.stringify(k)+':'+json(x)).join(',')+'}'}
const errorNames={'arithmetic':'Arithmetic','nonscalar':'NonScalar','incomparable':'Incomparable','nonboolean':'NonBoolean','like-operand':'LikeOperand','length-operand':'LengthOperand','containment-operand':'ContainmentOperand'};
function expectError(actual,expected,id){
 assert.ok(!actual.ok,JSON.stringify({id,actual,expected}));
 if(expected.stage==='compile'){
  assert.equal(actual.stage,'lower',id);
  const name={'nonscalar':'NonFiniteNumber','length-arity':'InvalidShape','unsupported-function':'Unsupported'}[expected.errorKind];
  assert.ok(name&&actual.message.includes(name),JSON.stringify({id,actual,expected}));
 }else{
  assert.equal(actual.stage,expected.stage,id);assert.ok(actual.message.includes(errorNames[expected.errorKind]),JSON.stringify({id,actual,expected}));
 }
}
for(const c of values.rows){
 const input=json(c.row);let expected=c.expression;
 const scalar=run(['eval','--frontend','generated','--mode','scalar','--query',c.source,'--input','-'],input,expected.kind==='error'&&expected.stage==='compile'?'lower':null);
 if(expected.kind==='error')expectError(scalar,expected,c.id);
 else if(expected.kind==='document')expectError(scalar,{stage:'evaluate',errorKind:'nonscalar'},c.id);
 else{
  assert.ok(scalar.ok,JSON.stringify({id:c.id,scalar,expected}));const actual=JSON.parse(scalar.out);
  if(expected.kind==='number'){assert.equal(actual.kind,'number');assert.equal(BigInt(actual.bits).toString(16).padStart(16,'0'),expected.bits);assert.equal(bits(actual.value),actual.bits)}
  else assert.deepEqual(actual,{kind:expected.kind,value:expected.kind==='null'?null:expected.value},c.id)
 }
 counters.scalarPassed++;
 const pred=run(['eval','--frontend','generated','--mode','predicate','--query',c.source,'--input','-'],input,expected.kind==='error'&&expected.stage==='compile'?'lower':null);
 expected=c.predicate;
 if(expected.kind==='error')expectError(pred,expected,c.id);
 else{
  assert.ok(pred.ok,JSON.stringify({id:c.id,pred,expected}));assert.equal(expected.kind,'bool');
  // Wode compilePredicate returns bool; the underlying scalar null must
  // remain Unknown in Woody's richer predicate envelope.
  assert.deepEqual(JSON.parse(pred.out),{matches:expected.value,truth:c.expression.kind==='null'?'unknown':String(expected.value)},c.id)
 }
 counters.predicatePassed++;counters.valueCases++;
}
const controls=[
 {source:'('.repeat(8)+'a=1'+')'.repeat(8),generated:'DepthLimit'},
 {source:'NOT '.repeat(64)+'a=1',generated:'DepthLimit'},
];
for(const c of controls){
 parse(c.source);const generated=run(['parse','--stdin'],c.source);assert.ok(!generated.ok&&generated.stage==='parse'&&generated.message.includes(c.generated),JSON.stringify(generated));
 const legacy=run(['eval','--frontend','legacy','--query',c.source,'--input','-'],'{"a":1}');assert.ok(legacy.ok);
 const legacyFormat=run(['fmt','--frontend','legacy','--',c.source]);
 differences.push({kind:'resource-policy',source:c.source,generated,legacyPredicateAccepted:true,legacyFormat});
}
const legacyDefault=run(['fmt',' age==+018.0 ']),legacyExplicit=run(['fmt','--frontend','legacy',' age==+018.0 ']);assert.deepEqual(legacyDefault,legacyExplicit);
assert.deepEqual(JSON.parse(run(['eval','--query','a=1','--input','-'],'{}').out),{matches:false,truth:'unknown'});
for(const [args,message] of [
 [['fmt','--frontend','nope','1'],'frontend must be legacy or generated'],
 [['eval','--mode','scalar','--input','-','--query','1'],'scalar mode requires --frontend generated'],
 [['eval','--mode','nope','--input','-','--query','1'],'mode must be predicate or scalar'],
]){
 assert.deepEqual(run(args,'{}','option'),{ok:false,stage:'option',message});
}
const receipt={revision,woodySha256:sha(readFileSync(woody)),mainCorpusSha256:sha(mainRaw),valueCorpusSha256:sha(valueRaw),counters,legacyCompatibilityControls:5,earlyStdinPipeClosures,differences};
if(receiptPath)writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({counters,differences:differences.length}));
