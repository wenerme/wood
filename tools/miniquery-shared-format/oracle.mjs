// Actual pinned Wode parser + formatter, applied to normalized shared
// semantics of the independent Wode value/evaluator corpus. No host functions.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const [checkout,mode='--check',corpusPath]=process.argv.slice(2);assert(checkout&&['--check','--write'].includes(mode));
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const root=resolve(checkout,'packages/wener-miniquery');
const blobs={
 'src/ast/parser.js':'091805a9dbab608335c9ed7321c73871e5195cd3',
 'src/ast/formatQuery.ts':'74d4762dc0098c40872c61ebe8a41e29609159bf',
 'src/ast/queryText.ts':'bdaa29077d1228f73d6fb9b09f00ad396213ffa3',
};
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),revision);
for(const [file,blob] of Object.entries(blobs)){
 assert.equal(git('rev-parse',revision+':packages/wener-miniquery/'+file),blob);
 const bytes=readFileSync(resolve(root,file));
 assert.equal(crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),blob);
}
registerHooks({resolve(specifier,context,nextResolve){
 if(context.parentURL?.startsWith(pathToFileURL(root).href+'/')&&specifier.startsWith('.')){
  const base=resolve(dirname(fileURLToPath(context.parentURL)),specifier);
  for(const candidate of [base+'.ts',resolve(base,'index.ts')])if(existsSync(candidate))return nextResolve(pathToFileURL(candidate).href,context);
 }
 return nextResolve(specifier,context);
}});
const {parse}=await import(pathToFileURL(resolve(root,'src/ast/parser.js')).href);
const {formatQuery}=await import(pathToFileURL(resolve(root,'src/ast/formatQuery.ts')).href);
const corpusFile=corpusPath??fileURLToPath(new URL('../miniquery-shared-value/cases.json',import.meta.url));
const raw=readFileSync(corpusFile,'utf8'),corpus=JSON.parse(raw);
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
assert.equal(corpus.revision,revision);assert.equal(corpus.rows.length,180);
// Shared model intentionally canonicalizes <> to != and recognized built-in
// function name case to LENGTH; preserve all other native expression shape.
function normalized(node){
 switch(node.type){
  case 'literal':case 'ref':return node;
  case 'compare':return {...node,op:node.op==='<>'?'!=':node.op,left:normalized(node.left),right:normalized(node.right)};
  case 'binary':return {...node,left:normalized(node.left),right:normalized(node.right)};
  case 'logic':return {...node,exprs:node.exprs.map(normalized)};
  case 'unary':return {...node,expr:normalized(node.expr)};
  case 'list':return {...node,items:node.items.map(normalized)};
  case 'func':assert.equal(node.name.toUpperCase(),'LENGTH');return {...node,name:'LENGTH',args:node.args.map(normalized)};
  case 'case':return {...node,condition:node.condition==null?node.condition:normalized(node.condition),cases:node.cases.map(c=>({when:normalized(c.when),then:normalized(c.then)})),...(node.else===undefined?{}:{else:normalized(node.else)})};
  default:throw new Error('unknown parsed type '+node.type);
 }
}
const rows=[],skipped=[];
for(const c of corpus.rows){
 if(c.expression.kind==='error'&&c.expression.stage==='compile'){
  skipped.push({id:c.id,reason:c.expression.errorKind});continue;
 }
 const ast=normalized(parse(c.source)),expected=formatQuery(ast);
 assert.deepEqual(parse(expected),ast,c.id);
 rows.push({id:c.id,source:c.source,expected});
}
// Additional spelling cases ensure the two intentional normalization rules
// are genuinely observed, not merely implemented in the oracle.
for(const [id,source] of [['shared-ne-angle','a <> -0'],['shared-length-mixed','LeNgTh("a😀") = 2'],['shared-normalized-ne-in-case','CASE WHEN a <> 1 THEN LeNgTh(a) ELSE 1 END']]){
 const ast=normalized(parse(source)),expected=formatQuery(ast);
 assert.deepEqual(parse(expected),ast,id);rows.push({id,source,expected});
}
const json=JSON.stringify({revision,blobs,corpusSha256:sha(raw),rows,skipped},null,2)+'\n';
const groups=[];for(let i=0;i<rows.length;i+=24)groups.push(rows.slice(i,i+24));
const toLit=s=>JSON.stringify(s);
let blood='// Generated from actual pinned Wode parser/formatter and normalized shared source corpus.\nnamespace wood.lang.miniquery\n\n';
blood+='priv struct SharedFormatCase{source:str,expected:str}\n';
blood+='priv fn shared_format_groups()->u64{'+groups.length+'u64}\n';
blood+='priv fn shared_format_cases(group:u64)->Vec<SharedFormatCase>{match group{\n';
groups.forEach((g,i)=>blood+='    '+i+'u64=>shared_format_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn shared_format_group_'+i+'()->Vec<SharedFormatCase>{[\n'+g.map(c=>'    SharedFormatCase{source:'+toLit(c.source)+',expected:'+toLit(c.expected)+'},').join('\n')+'\n]}\n');
const folder=dirname(fileURLToPath(import.meta.url));
for(const [file,text] of [[resolve(folder,'cases.json'),json],[resolve(folder,'../../pkg/lang/miniquery/shared_format_reference.blood'),blood]]){
 if(mode==='--write')writeFileSync(file,text);else assert.equal(readFileSync(file,'utf8'),text);
}
console.log(JSON.stringify({cases:rows.length,skipped:skipped.length,corpusSha256:sha(raw),jsonSha256:sha(json),bloodSha256:sha(blood)}));
