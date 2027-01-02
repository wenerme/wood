// Exact Wode BlobLiteral and CURRENT_DATE_TIME reference; audited location helper only.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check']=process.argv.slice(2);
assert(checkout&&peggyRoot&&['--check','--write'].includes(mode));
const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));
assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const blob=bytes=>crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);
function source(path,expected){assert.equal(git('rev-parse',revision+':'+path),expected);const b=readFileSync(resolve(checkout,path));assert.equal(blob(b),expected);return b.toString('utf8')}
const path='packages/wener-miniquery/src/sqlite/grammar/tokens.peggy',expected='6bc3ed3290bbe45a143b567d7ec05102627aa5e1';
const text=source(path,expected),ast=peggy.parser.parse(text,{grammarSource:path,reservedWords:peggy.RESERVED_WORDS});
const helperPath='packages/wener-miniquery/src/sqlite/grammar/query.peggy',helperBlob='9b1bd2643a5b8cf3f3bafb855780c8b1da5a56bc';
const helperSource=source(helperPath,helperBlob),hs=helperSource.indexOf('  const withLocations ='),he=helperSource.indexOf('\n  function omit(');assert(hs>=0&&he>hs);
const helper=helperSource.slice(hs,he),expectedHelper='  const withLocations = options.locations === true;\n\n  function at(node, span) {\n    if (!withLocations) return node;\n    const { start, end } = span ?? range();\n    return { ...node, loc: { start, end } };\n  }\n';assert.equal(helper,expectedHelper);
const expectedAction=" return at({ type: 'Literal', kind: 'blob', value }); ";
const allowed=new Set(['action','sequence','choice','literal','class','labeled','text','zero_or_more','rule_ref','simple_not','group']);
const map=new Map(ast.rules.map(r=>[r.name,r])),names=new Set(),actions=[];
function walk(name){if(names.has(name))return;names.add(name);assert(map.has(name),name);visit(map.get(name).expression)}
function visit(n){assert(allowed.has(n.type),`unreviewed node ${n.type}`);if(n.type==='rule_ref')walk(n.name);if(n.type==='action'){assert.equal(n.code,expectedAction);actions.push(n)}if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
const starts=['BlobLiteral','CURRENT_DATE_TIME'];for(const start of starts)walk(start);assert.equal(actions.length,1);assert.deepEqual([...names].sort(),['BlobLiteral','CURRENT_DATE_TIME','ident_part']);
const ruleSpans=ast.rules.filter(r=>names.has(r.name)).map(r=>({name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure=ruleSpans.map(s=>s.source).join('');const local=peggy.parser.parse(closure,{reservedWords:peggy.RESERVED_WORDS}),site=local.rules.find(r=>r.name==='BlobLiteral').expression;
assert.equal(site.code,expectedAction);assert.equal(site.expression.elements[2].label,'value');
const start=Buffer.byteLength(closure.slice(0,site.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,site.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+site.code+'}');
const bindings=[{kind:'action',start,end,expected_body:site.code,function_name:'hook_blob_literal',labels:['value']}];
// Only the exact audited location helper from query.peggy and one fixed action.
const parser=peggy.generate('{\n'+helper+'\n}\n'+closure,{allowedStartRules:starts});
const inputs=new Set(['',"x''","X''","x'00'","x'0'","x'001'","x'0011'","X'aAbB'","x'ff'","x'fF'","x'gg'","x'FF FF'","x'FF_FF'","x'FF\n'","x'\0'","x'😀'","x'\ud800'","x'00' "," x'00'","x'00'x","x'0000'","x'00''11'","X'12'",'CURRENT_DATE','CURRENT_TIME','CURRENT_TIMESTAMP','current_date','Current_Time','cUrRenT_TiMeStAmP','CURRENT_DATE1','CURRENT_DATE$','CURRENT_DATE_','CURRENT_DATEé','CURRENT_DATE😀','CURRENT_DATE\ud800','CURRENT_DATE\0','CURRENT_DATE!',' CURRENT_TIME','CURRENT_TIME()','CURRENT_TIMESTAM','CURRENT_TIMESTAMPS','current_date\n','current_date\uFEFF','CURRENT_TIMEſTAMP','CURRENT_DATE\u212a']);
for(const keyword of ['CURRENT_DATE','CURRENT_TIME','CURRENT_TIMESTAMP'])for(const suffix of ['','a','0','$','_','é','😀','\ud800','\udc00','\ufeff','\0',' ','\n','!','(','.']){inputs.add(keyword+suffix);inputs.add(keyword.toLowerCase()+suffix);inputs.add(keyword[0]+keyword.slice(1).toLowerCase()+suffix)}
for(let i=0;i<128;i++){const c=String.fromCharCode(i);inputs.add("x'"+c+"'");inputs.add("x'0"+c+"'");inputs.add('CURRENT_DATE'+c)}
let state=0x2e8871b3;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>16)%n};const alphabet=['0','1','a','f','F','9','g','_',' ','\n','\0','😀','\ud800',"'"];
for(let i=0;i<180;i++){let body='',len=pick(20);for(let j=0;j<len;j++)body+=alphabet[pick(alphabet.length)];inputs.add((i%2?'X':'x')+"'"+body+"'")}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const kinds={CURRENT_DATE:'Date',CURRENT_TIME:'Time',CURRENT_TIMESTAMP:'Timestamp'};
function attempt(input,startRule,locations){try{return{accepted:true,value:parser.parse(input,{startRule,locations})}}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{accepted:false}}}
const cases=[...inputs].map(input=>{const a=attempt(input,'BlobLiteral',false),l=attempt(input,'BlobLiteral',true),k=attempt(input,'CURRENT_DATE_TIME',false);assert.equal(a.accepted,l.accepted);
 if(a.accepted){assert.deepEqual(a.value,{type:'Literal',kind:'blob',value:a.value.value});assert.deepEqual(l.value,{...a.value,loc:{start:0,end:input.length}})}
 if(k.accepted){assert.equal(k.value,input);assert(kinds[k.value.toUpperCase()])}
 return{units:units(input),...(a.accepted?{blob:a.value.value,loc:l.value.loc}:{}),...(k.accepted?{keyword:k.value,kind:kinds[k.value.toUpperCase()]}:{})};});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';let blood='// Exact Peggy 5.1.1 BlobLiteral/CURRENT_DATE_TIME oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex.literal\n\npriv struct LiteralCase{input:Vec<u16>,blob:Option<str>,keyword:Option<KeywordKind>,keyword_raw:str}\n';
const groups=[];for(let i=0;i<cases.length;i+=48)groups.push(cases.slice(i,i+48));
blood+='priv fn literal_case_groups()->u64{'+groups.length+'u64}\npriv fn literal_cases(group:u64)->Vec<LiteralCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>literal_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn literal_group_'+i+'()->Vec<LiteralCase>{[\n'+g.map(c=>'    LiteralCase{input:'+arr(c.units)+',blob:'+(c.blob!==undefined?'.Some('+JSON.stringify(c.blob)+')':'.None')+',keyword:'+(c.kind?'.Some(.'+c.kind+')':'.None')+',keyword_raw:'+JSON.stringify(c.keyword??'')+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url)),json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),helperSha256:sha(helper),cases},null,2)+'\n';
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,ruleSpans,closureSha256:sha(closure),helper:{path:helperPath,blob:helperBlob,start:hs,end:he,unit:'utf16',sha256:sha(helper)},bindings};
for(const [file,out] of [[resolve(dir,'literal.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/literal_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out)}
console.log(JSON.stringify({rules:ruleSpans.length,bindings:bindings.length,cases:cases.length,checks:cases.length*3,blobAccepted:cases.filter(c=>c.blob!==undefined).length,keywordAccepted:cases.filter(c=>c.kind).length,closureSha256:sha(closure),helperSha256:sha(helper),jsonSha256:sha(json),bloodSha256:sha(blood)}));
