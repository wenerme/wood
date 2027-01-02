// Offline actual Wode parser + formatter, pinned source and existing
// independently generated Main corpus. No arbitrary submitted host code.
import {registerHooks} from 'node:module';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const [checkout,mode='--check',corpusPath]=process.argv.slice(2);
assert(checkout&&['--check','--write'].includes(mode),'Usage: oracle.mjs WODE_CHECKOUT [--check|--write] [MAIN_CORPUS]');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git(['rev-parse','HEAD']),revision);
const root=resolve(checkout,'packages/wener-miniquery');
const paths={
 'src/ast/parser.js':'091805a9dbab608335c9ed7321c73871e5195cd3',
 'src/ast/formatQuery.ts':'74d4762dc0098c40872c61ebe8a41e29609159bf',
 'src/ast/queryText.ts':'bdaa29077d1228f73d6fb9b09f00ad396213ffa3',
};
for(const [file,blob] of Object.entries(paths)){
 const rel='packages/wener-miniquery/'+file;
 assert.equal(git(['rev-parse',revision+':'+rel]),blob);
 const bytes=readFileSync(resolve(root,file));
 assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),blob);
}
registerHooks({resolve(specifier,context,nextResolve){
 if(context.parentURL?.startsWith(pathToFileURL(root).href+'/')&&specifier.startsWith('.')){
  const base=resolve(dirname(fileURLToPath(context.parentURL)),specifier);
  for(const candidate of [base+'.ts',resolve(base,'index.ts')]) if(existsSync(candidate))return nextResolve(pathToFileURL(candidate).href,context);
 }
 return nextResolve(specifier,context);
}});
const {parse}=await import(pathToFileURL(resolve(root,'src/ast/parser.js')).href);
const {formatQuery}=await import(pathToFileURL(resolve(root,'src/ast/formatQuery.ts')).href);
const corpusFile=corpusPath??fileURLToPath(new URL('../peg-wode-miniquery-main/corpus.json',import.meta.url));
const raw=readFileSync(corpusFile,'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const corpus=JSON.parse(raw);
assert.equal(corpus.peggy,'5.1.1');
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const vec=us=>'['+us.map(u=>u+'u16').join(',')+']';
const classify=ast=>{
 let output;
 try{output=formatQuery(ast)}catch(e){
  if(e.message.includes('Number can not be written'))return {status:'NonFinite'};
  if(e.message.includes('both quote characters'))return {status:'StringRefusal'};
  throw e;
 }
 try{assert.deepEqual(parse(output),ast);return {status:'Exact',output}}
 catch{return {status:'Mismatch',output}}
};
const sourceCases=corpus.cases.filter(row=>row.start===0&&row.expected.ok).map(row=>({
  input:row.units,...classify(parse(String.fromCharCode(...row.units)))
}));
assert.equal(sourceCases.length,242);
// These targeted source cases examine distinctions not all explicit in the
// broad Main corpus: absent condition/ELSE vs literal NULL, empty and nested
// CASE results, and preserving literal control characters rather than escapes.
const targetedSources=[
 'case when true then null end',
 'case when true then null else null end',
 'case null when null then null end',
 'case null when null then null else null end',
 'case when false then "" else -0 end',
 'case when true then case null when null then -0 end else null end',
 'a = "\\n"', 'a = "\n"', 'a = "\r\n"',
 `a = 'has " quote'`,
 `a = "has ' quote"`,
];
for(const input of targetedSources)sourceCases.push({input:units(input),...classify(parse(input))});
// Manual strings test the publicly constructible Text domain, including raw
// UTF-16 units and controls that cannot be safely represented as source escapes.
const stringCases=[
 '', 'a', '\0', '\t', '\r\n', '\u2028\u2029', '\\n', '\\',
 "has ' quote", 'has " quote', `both ' and "`,
 '😀', '\ud800', '\udc00', '\ud800A\udc00', '\u00e9e\u0301',
 '/* not comment */ -- literal', '\u0001\u001f\u007f',
].map(value=>({units:units(value),...classify({type:'literal',value})}));
// Explicitly exercise formatter-owned semantics even for manual typed
// values, not only numbers selected by the source grammar.
const view=new DataView(new ArrayBuffer(8));
const bitsOf=n=>{view.setFloat64(0,n);return view.getBigUint64(0)};
let patterns=new Set([0n,1n,0x8000000000000000n,0x8000000000000001n,0x000fffffffffffffn,
 0x0010000000000000n,0x7fefffffffffffffn,0xffefffffffffffffn,0x7ff0000000000000n,
 0xfff0000000000000n,0x7ff8000000000000n,
 ...[0.1,1/3,0.000001,0.0000001,-0.0000001,1e20,1e21,1e22,1.7976931348623157e308,
  9007199254740991,9007199254740992,9007199254740994,1.2345678901234567].map(bitsOf)]);
let state=0x4d595df4d0f33173n;
const mask=(1n<<64n)-1n;
for(let i=0;i<256;i++){state=(state*6364136223846793005n+1442695040888963407n)&mask;patterns.add(state)}
const numeric=[...patterns].map(bits=>{
 view.setBigUint64(0,bits);return {bits,...classify({type:'literal',value:view.getFloat64(0)})};
});
function count(rows){const o={};for(const row of rows)o[row.status]=(o[row.status]??0)+1;return o;}
let output='// Exact pinned Wode parser + formatter expectations. Do not hand edit.\nnamespace wood.lang.miniquery\n\n';
output+='@derive(Copy,Eq)\npriv enum AstFormatExpected{Exact,NonFinite,StringRefusal,Mismatch}\n';
output+='priv struct AstFormatSourceCase{input:Vec<u16>,expected:Vec<u16>,status:AstFormatExpected}\n';
output+='priv struct AstFormatNumberCase{bits:u64,expected:str,status:AstFormatExpected}\n';
output+='priv struct AstFormatStringCase{units:Vec<u16>,expected:Vec<u16>,status:AstFormatExpected}\n';
function grouped(rows,type,prefix,emit){
 const groups=[];
 for(let i=0;i<rows.length;i+=24)groups.push(rows.slice(i,i+24));
 output+='priv fn '+prefix+'_groups()->u64{'+groups.length+'u64}\n';
 output+='priv fn '+prefix+'_cases(group:u64)->Vec<'+type+'>{match group{\n';
 groups.forEach((g,i)=>output+='    '+i+'u64=>'+prefix+'_group_'+i+'(),\n');
 output+='    _=>[],\n}}\n';
 groups.forEach((g,i)=>output+='priv fn '+prefix+'_group_'+i+'()->Vec<'+type+'>{[\n'+g.map(emit).join('\n')+'\n]}\n');
}
grouped(sourceCases,'AstFormatSourceCase','ast_format_source',c=>
 '    AstFormatSourceCase{input:'+vec(c.input)+',expected:'+vec(c.output===undefined?[]:units(c.output))+',status:.'+c.status+'},');
grouped(numeric,'AstFormatNumberCase','ast_format_number',c=>
 '    AstFormatNumberCase{bits:'+c.bits+'u64,expected:'+JSON.stringify(c.output??'')+',status:.'+c.status+'},');
grouped(stringCases,'AstFormatStringCase','ast_format_string',c=>
 '    AstFormatStringCase{units:'+vec(c.units)+',expected:'+vec(c.output===undefined?[]:units(c.output))+',status:.'+c.status+'},');
const target=fileURLToPath(new URL('../../pkg/lang/miniquery/ast_format_reference.blood',import.meta.url));
if(mode==='--check')assert.equal(readFileSync(target,'utf8'),output);
else writeFileSync(target,output);
console.log(JSON.stringify({sourceCases:sourceCases.length,sourceCounts:count(sourceCases),numericCases:numeric.length,numericCounts:count(numeric),stringCases:stringCases.length,stringCounts:count(stringCases),mainCorpusSha256:sha(raw),fixtureSha256:sha(output)}));
