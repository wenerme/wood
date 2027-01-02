// Exact pinned Wode SQLite single quoted string lexical action oracle.
// Never evaluate an upstream grammar initializer or unreviewed action.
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
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),revision);
const path='packages/wener-miniquery/src/sqlite/grammar/tokens.peggy',expected='6bc3ed3290bbe45a143b567d7ec05102627aa5e1';
assert.equal(git('rev-parse',revision+':'+path),expected);
const bytes=readFileSync(resolve(checkout,path));assert.equal(blob(bytes),expected);
const text=bytes.toString('utf8'),ast=peggy.parser.parse(text,{grammarSource:path,reservedWords:peggy.RESERVED_WORDS});
const rule=ast.rules.find(r=>r.name==='string_value');assert(rule);
const start=rule.location.start.offset,end=rule.location.end.offset,closure=text.slice(start,end);
const action=' return body.replaceAll("\'\'", "\'"); ';
const allowed=new Set(['named','action','sequence','literal','labeled','text','zero_or_more','choice','class']);
const actions=[];
function visit(node){
 assert(allowed.has(node.type),`unreviewed node ${node.type}`);
 if(node.type==='action'){assert.equal(node.code,action);actions.push(node)}
 if(node.expression)visit(node.expression);
 for(const child of node.elements??[])visit(child);
 for(const child of node.alternatives??[])visit(child);
}
visit(rule.expression);assert.equal(actions.length,1);
const site=actions[0];assert.equal(site.expression.elements[1].label,'body');
const actionStart=Buffer.byteLength(text.slice(start,site.codeLocation.start.offset-1));
const actionEnd=Buffer.byteLength(text.slice(start,site.codeLocation.end.offset+1));
assert.equal(Buffer.from(closure).subarray(actionStart,actionEnd).toString(),'{'+action+'}');
const manifest={version:2,bindings:[{kind:'action',start:actionStart,end:actionEnd,expected_body:action,function_name:'hook_sqlite_string',labels:['body']}]};
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,start,end,unit:'utf16',closureSha256:sha(closure),action:{start:actionStart,end:actionEnd,unit:'utf8_byte',body:action}};
// Generate ONLY this exact audited one-rule closure, whose only action is the
// fixed string replacement reviewed above. No other Wode code is executed.
const parser=peggy.generate(closure,{allowedStartRules:['string_value']});
const inputs=new Set(['',"'","''","'''","''''","'''''","''''''","'abc'","'a''b'","'a''''b'","'a''b''c'","'a' 'b'","'a'\n'b'"," 'a'","'a' ",'"x"','`x`','[x]',"'\\n'","'\\'","'a\\'b'","'a\0b'","'😀'","'\ud800'","'\udc00'","'\ud800\udc00'","'a\ud800''\udc00'","'a\r\nb'","'\u2028'","'\u2029'"]);
for(let i=0;i<128;i++){
 const c=String.fromCharCode(i);inputs.add(c);inputs.add("'"+c+"'");inputs.add("'a"+c+"'b'");
}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
let state=0xd1cba751;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>16)%n};
const alphabet=["'","''",'a','Z','\\','0',' ','\t','\n','\r','\0','😀','é','\ud800','\udc00'];
for(let i=0;i<400;i++){
 let body='',len=pick(16);for(let j=0;j<len;j++)body+=alphabet[pick(alphabet.length)];inputs.add("'"+body+"'");if(i%5===0)inputs.add("'"+body);
}
const cases=[...inputs].map(input=>{
 try{const value=parser.parse(input,{startRule:'string_value'});assert.equal(typeof value,'string');return {units:units(input),value:units(value)}}catch(error){if(!(error instanceof parser.SyntaxError))throw error;return {units:units(input)}}
});
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
let blood='// Exact independent Peggy 5.1.1 SQLite string_value oracle; do not hand edit.\nnamespace wood.lang.sqlite.lex\n\npriv struct SqliteStringCase{input:Vec<u16>,value:Option<Vec<u16>>}\n';
const groups=[];for(let i=0;i<cases.length;i+=40)groups.push(cases.slice(i,i+40));
blood+='priv fn sqlite_string_case_groups()->u64{'+groups.length+'u64}\npriv fn sqlite_string_cases(group:u64)->Vec<SqliteStringCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>sqlite_string_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn sqlite_string_group_'+i+'()->Vec<SqliteStringCase>{[\n'+g.map(c=>'    SqliteStringCase{input:'+arr(c.units)+',value:'+(c.value?'.Some('+arr(c.value)+')':'.None')+'},').join('\n')+'\n]}\n');
const dir=dirname(fileURLToPath(import.meta.url));
const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),cases},null,2)+'\n';
for(const [file,out] of [[resolve(dir,'string.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify(manifest,null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/sqlite/lex/string_reference.blood'),blood]]){
 if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out);
}
console.log(JSON.stringify({rules:1,cases:cases.length,accepted:cases.filter(c=>c.value).length,rejected:cases.filter(c=>!c.value).length,closureSha256:sha(closure),jsonSha256:sha(json),bloodSha256:sha(blood),actionStart,actionEnd}));
