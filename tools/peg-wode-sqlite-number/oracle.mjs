// Exact Wode number_token closure and pinned, audited pure numeric helper.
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
const allowed=new Set(['named','action','sequence','choice','literal','class','labeled','text','zero_or_more','one_or_more','optional','rule_ref','simple_not','group']);
const map=new Map(ast.rules.map(r=>[r.name,r])),names=new Set(),actions=[];
function walk(name){if(names.has(name))return;names.add(name);assert(map.has(name),name);visit(map.get(name).expression)}
function visit(n){assert(allowed.has(n.type),`unreviewed node ${n.type}`);if(n.type==='rule_ref')walk(n.name);if(n.type==='action'){assert.equal(n.code,expectedAction);actions.push(n)}if(n.expression)visit(n.expression);for(const e of n.elements??[])visit(e);for(const e of n.alternatives??[])visit(e)}
walk('number_token');assert.equal(actions.length,1);assert.deepEqual([...names].sort(),['decimal_number','digits','hex_digits','ident_part','number_token']);
const ruleSpans=ast.rules.filter(r=>names.has(r.name)).map(r=>({name:r.name,start:r.location.start.offset,end:r.location.end.offset,source:text.slice(r.location.start.offset,r.location.end.offset)}));
const closure=ruleSpans.map(s=>s.source).join('');const local=peggy.parser.parse(closure,{reservedWords:peggy.RESERVED_WORDS}),site=local.rules.find(r=>r.name==='number_token').expression.expression;
assert.equal(site.code,expectedAction);assert.equal(site.expression.label,'value');
const start=Buffer.byteLength(closure.slice(0,site.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,site.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+site.code+'}');
const bindings=[{kind:'action',start,end,expected_body:site.code,function_name:'hook_number_token',labels:['value']}];
// Run only the pinned reviewed pure helper slice and exact single action.
const parser=peggy.generate('{{\n'+helperJS+'\n}}\n'+closure,{allowedStartRules:['number_token']});
const inputs=new Set(['','0','00','1','1_2','1__2','1_','_1','.','0.','.0','0.0','0..0','0e','0e+','0e-','0e1','0E+2','0e-2','0e1_2','0e1__2','00_00','+1','-1','0x','0X0','0x_0','0x0_','0x0__1','0xFF','0Xdead_BEEF','0xG','0x1G','0x1e+1','0x1.2','0x1_2','0x00000000000000000000000000000000','0xffffffffffffffff','0x10000000000000000','0x00010000000000000000','0x10000000000000000!','0x10000000000000000x','0x10000000000000000\0','NaN','Infinity','١','１','1é','1😀','1\ud800','1\ufeff','1$','1_','1\0','1\n',' 1','1 ','1;']);
for(const mantissa of ['0','01','1_2','.1','.1_2','1.','1.0','1_2.3_4','1._2','1__2','1_','0.0_0'])for(const exp of ['','e0','E+1','e-1','e1_0','e_1','e','e+','e1_','e01'])for(const suffix of ['','x','!'])inputs.add(mantissa+exp+suffix);
for(const digits of ['0','1','f','F','a'])for(const len of [1,2,15,16,17,18,32])for(const zero of ['','0','0000','0_0_'])for(const sep of ['','_'])inputs.add('0x'+zero+Array(len).fill(digits).join(sep));
for(const suffix of ['','x','_','!','\0','\n','😀','\ud800','$']){inputs.add('0x123456789abcdef0'+suffix);inputs.add('0x123456789abcdef01'+suffix)}
let state=0x78c2b351;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>16)%n};const alphabet=['0','1','a','f','X','x','e','E','_','+','-','.',' ','\0','😀','\ud800'];
for(let i=0;i<300;i++){let value=['','0x','0X','.'][pick(4)],len=pick(18);for(let j=0;j<len;j++)value+=alphabet[pick(alphabet.length)];inputs.add(value)}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const cases=[...inputs].map(input=>{try{const value=parser.parse(input,{startRule:'number_token'});assert.equal(value,input);return{units:units(input),status:'Accepted',value,kind:/^0x/i.test(value)?'Hexadecimal':'Decimal'}}catch(e){if(!(e instanceof parser.SyntaxError))throw e;return{units:units(input),status:e.message==='invalid SQLite numeric literal'?'InvalidLiteral':'Mismatch'}}});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';let blood='// Exact Peggy 5.1.1 number_token oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex.number\n\npriv enum Expected{Mismatch,InvalidLiteral,Accepted{kind:Kind,raw:str}}\npriv struct NumberCase{input:Vec<u16>,expected:Expected}\n';
const groups=[];for(let i=0;i<cases.length;i+=40)groups.push(cases.slice(i,i+40));
blood+='priv fn number_case_groups()->u64{'+groups.length+'u64}\npriv fn number_cases(group:u64)->Vec<NumberCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>number_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn number_group_'+i+'()->Vec<NumberCase>{[\n'+g.map(c=>'    NumberCase{input:'+arr(c.units)+',expected:'+(c.status==='Accepted'?'.Accepted{kind:.'+c.kind+',raw:'+JSON.stringify(c.value)+'}':'.'+c.status)+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url)),json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),helperSha256:sha(helper),cases},null,2)+'\n';
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,ruleSpans,closureSha256:sha(closure),helper:{path:syntaxPath,blob:syntaxBlob,start:hs,end:he,unit:'utf16',sha256:sha(helper)},bindings};
for(const [file,out] of [[resolve(dir,'number.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/number_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out)}
console.log(JSON.stringify({rules:ruleSpans.length,bindings:bindings.length,cases:cases.length,accepted:cases.filter(c=>c.status==='Accepted').length,mismatch:cases.filter(c=>c.status==='Mismatch').length,invalid:cases.filter(c=>c.status==='InvalidLiteral').length,closureSha256:sha(closure),helperSha256:sha(helper),jsonSha256:sha(json),bloodSha256:sha(blood)}));
