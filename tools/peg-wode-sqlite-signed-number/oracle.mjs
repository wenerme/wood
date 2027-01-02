// Exact Wode SignedNumber and number_token closure and pinned, audited pure numeric helper.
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
const syntaxPath='packages/wener-miniquery/src/sqlite/syntax.ts',syntaxBlob='52a96d1461c8cc85a239ceed449334cb68c3721b';
const syntax=source(syntaxPath,syntaxBlob),hs=syntax.indexOf('const decimal ='),he=syntax.indexOf('\nexport const sqlitePrecedence');assert(hs>=0&&he>hs);
const helper=syntax.slice(hs,he),helperJS=helper.replace('export function isSqliteNumber(token: string): boolean','function isSqliteNumber(token)');assert.equal(helperJS.includes('export'),false);assert.equal(sha(helper),'1034c75daea82388390aea7db71343dd0208d4d1c6c4fa694c3a8633c9a6af41');
const expectedAction="\n      if (!isSqliteNumber(value)) error('invalid SQLite numeric literal');\n      return value;\n    ";
const allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','optional','rule_ref','simple_not','simple_and','any','group']);
const signedAction=" return (sign ?? '') + n; ";
const map=new Map(ast.rules.map(r=>[r.name,r])),names=new Set(),actions=[];
function walk(name){if(names.has(name))return;names.add(name);assert(map.has(name),name);visit(map.get(name).expression)}
function visit(n){assert(allowed.has(n.type),`unreviewed node ${n.type}`);if(n.type==='rule_ref')walk(n.name);if(n.type==='action'){assert([expectedAction,signedAction].includes(n.code));actions.push(n)}if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
walk('SignedNumber');walk('number_token');assert.equal(actions.length,2);assert.deepEqual([...names].sort(),['SignedNumber','_','block_comment','decimal_number','digits','hex_digits','ident_part','line_comment','number_token','white'].sort());
const ruleSpans=ast.rules.filter(r=>names.has(r.name)).map(r=>({name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure=ruleSpans.map(s=>s.source).join('');const local=peggy.parser.parse(closure,{reservedWords:peggy.RESERVED_WORDS});
const bindings=[];
for(const name of ['SignedNumber','number_token']){
 const rule=local.rules.find(r=>r.name===name),site=name==='number_token'?rule.expression.expression:rule.expression;
 const action=name==='number_token'?expectedAction:signedAction;
 assert.equal(site.code,action);
 const start=Buffer.byteLength(closure.slice(0,site.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,site.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+site.code+'}');
 bindings.push({kind:'action',start,end,expected_body:site.code,function_name:name==='number_token'?'hook_number_token':'hook_signed_number',labels:name==='number_token'?['value']:['sign','n']});
}
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n'+closure,{allowedStartRules:['number_token','SignedNumber']});
const inputs=new Set(['','+','-','1','+1','-1','+ 1','- 1',' 1','--1','- -1','++1','+--x\n1','+--x1','+/*x*/1','-/*x*/1','/*x*/1','+/**/1','+/*1','+/* */1','+/*x*/ 1','+/*x/*y*/1','+/*x*/ /*y*/ 1','+\v1','+\ufeff1','+\u00a01','+\0'+'1','+--\r1','+--\r\n1','0x10000000000000000!','-0x10000000000000000x','+0x10000000000000000','0x10000000000000000',' +1','-1 ','1  ','.1','-.1','+ 1_2.3E-4']);
const signs=['','+','-','++','--','+-'];const trivia=['',' ','\t','\n','\r\n','\f','\v','\ufeff','\u00a0','/**/','/*x*/','/*x','--x\n','--x',' --x\n /*y*/ ','\0'];
const magnitudes=['0','00','1_2','1.','.5','1_2.3_4E-5_6','1e','1e+','1__2','0x','0XAb_Cd','0x0000000000000000000','0xffffffffffffffff','0x10000000000000000','0x10000000000000000!','0x10000000000000000x','1é','1$','1\ud800','1 ','1;'];
for(const s of signs)for(const t of trivia)for(const n of magnitudes)inputs.add(s+t+n);
let state=0xb213a1c8;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>16)%n};const alphabet=['0','1','a','f','X','x','e','E','_','+','-','.',' ','/','*','\n','\0','😀','\ud800'];
for(let i=0;i<200;i++){let value=['','+','-'][pick(3)],len=pick(18);for(let j=0;j<len;j++)value+=alphabet[pick(alphabet.length)];inputs.add(value)}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const cases=[...inputs].map(input=>{try{const value=parser.parse(input,{startRule:'SignedNumber'});assert.equal(typeof value,'string');const sign=value.startsWith('+')?'Plus':value.startsWith('-')?'Minus':'Unsigned';const magnitude=sign==='Unsigned'?value:value.slice(1);return{units:units(input),status:'Accepted',value,sign,kind:/^0x/i.test(magnitude)?'Hexadecimal':'Decimal'}}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{units:units(input),status:e.message==='invalid SQLite numeric literal'?'InvalidLiteral':'Mismatch'}}});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';let blood='// Exact Peggy 5.1.1 SignedNumber oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex.number\n\npriv enum SignedExpected{Mismatch,InvalidLiteral,Accepted{sign:Sign,kind:Kind,raw:str}}\npriv struct SignedNumberCase{input:Vec<u16>,expected:SignedExpected}\n';
const groups=[];for(let i=0;i<cases.length;i+=40)groups.push(cases.slice(i,i+40));
blood+='priv fn signed_number_case_groups()->u64{'+groups.length+'u64}\npriv fn signed_number_cases(group:u64)->Vec<SignedNumberCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>signed_number_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn signed_number_group_'+i+'()->Vec<SignedNumberCase>{[\n'+g.map(c=>'    SignedNumberCase{input:'+arr(c.units)+',expected:'+(c.status==='Accepted'?'.Accepted{sign:.'+c.sign+',kind:.'+c.kind+',raw:'+JSON.stringify(c.value)+'}':'.'+c.status)+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url)),json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),helperSha256:sha(helper),cases},null,2)+'\n';
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,ruleSpans,closureSha256:sha(closure),helper:{path:syntaxPath,blob:syntaxBlob,start:hs,end:he,unit:'utf16',sha256:sha(helper)},bindings};
for(const [file,out] of [[resolve(dir,'signed_number.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/signed_number_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out)}
console.log(JSON.stringify({rules:ruleSpans.length,bindings:bindings.length,cases:cases.length,accepted:cases.filter(c=>c.status==='Accepted').length,mismatch:cases.filter(c=>c.status==='Mismatch').length,invalid:cases.filter(c=>c.status==='InvalidLiteral').length,closureSha256:sha(closure),helperSha256:sha(helper),jsonSha256:sha(json),bloodSha256:sha(blood)}));
