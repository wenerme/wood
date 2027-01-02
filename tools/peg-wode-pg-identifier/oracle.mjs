// Exact Wode PostgreSQL bare/quoted/label lexical action oracle. No upstream
// initializer, predicate, or other unreviewed executable code is evaluated.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const [checkout,peggyRoot,mode='--check']=process.argv.slice(2);
assert(checkout&&peggyRoot&&['--check','--write'].includes(mode));
const require=createRequire(import.meta.url),peggy=require(resolve(peggyRoot));assert.equal(peggy.VERSION,'5.1.1');
const sha=x=>createHash('sha256').update(x).digest('hex');
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/parser.js'))),'7170350632c02f6c0755bfd4e9c7836cc8d7f1a6');
assert.equal(blob(readFileSync(resolve(peggyRoot,'lib/peg.js'))),'d2a42492cf195e028f545e070173842d56579f11');
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d',path='packages/wener-miniquery/src/postgres/grammar/tokens.peggy',expected='cb292113a3fb94991001fd63cabdfeae28ee1fcb';
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();assert.equal(git('rev-parse','HEAD'),revision);assert.equal(git('rev-parse',revision+':'+path),expected);
const bytes=readFileSync(resolve(checkout,path));assert.equal(blob(bytes),expected);const text=bytes.toString('utf8');
const selected=['ident_start','ident_tag_part','ident_part','bare_identifier','quoted_identifier','label'];
const starts=['bare_identifier','quoted_identifier','label'];
const upstream=peggy.parser.parse(text),rules=upstream.rules.filter(r=>selected.includes(r.name)).map(r=>{const start=r.location.start.offset,end=r.location.end.offset,source=text.slice(start,end);return {name:r.name,start,end,unit:'utf16',source,sha256:sha(source)};});assert.deepEqual(rules.map(r=>r.name),selected);
const closure=rules.map(r=>r.source).join('\n');const ast=peggy.parser.parse(closure);assert.equal(ast.rules.length,6);assert.equal(ast.imports.length,0);assert.equal(ast.initializer,null);assert.equal(ast.topLevelInitializer,null);
const reviewed=new Map([
 [' return raw.replace(/[A-Z]/g, (c) => c.toLowerCase()); ',{function_name:'hook_pg_bare',labels:['raw'],rule:'bare_identifier',shape:'labeled'}],
 [' return \'"\'; ',{function_name:'hook_pg_double_quote',labels:[],rule:'quoted_identifier',shape:'literal'}],
 [' return value.join(""); ',{function_name:'hook_pg_quoted',labels:['value'],rule:'quoted_identifier',shape:'sequence'}],
]);
const allowed=new Set(['action','choice','sequence','labeled','text','group','rule_ref','one_or_more','zero_or_more','class','literal']);const bindings=[];const seen=new Set();
function inspect(node,rule){assert.ok(allowed.has(node.type),node.type);if(node.type==='rule_ref')assert.ok(selected.includes(node.name));if(node.type==='action'){
 const site=reviewed.get(node.code);assert.ok(site);assert.equal(site.rule,rule);assert.equal(site.shape,node.expression.type);assert.ok(!seen.has(node.code));seen.add(node.code);
 if(site.function_name==='hook_pg_bare')assert.equal(node.expression.label,'raw');
 if(site.function_name==='hook_pg_double_quote')assert.equal(node.expression.value,'""');
 if(site.function_name==='hook_pg_quoted')assert.equal(node.expression.elements[1].label,'value');
 const start=Buffer.byteLength(closure.slice(0,node.codeLocation.start.offset-1)),end=Buffer.byteLength(closure.slice(0,node.codeLocation.end.offset+1));assert.equal(Buffer.from(closure).subarray(start,end).toString(),'{'+node.code+'}');
 bindings.push({kind:'action',start,end,expected_body:node.code,function_name:site.function_name,labels:site.labels});}
 if(node.expression)inspect(node.expression,rule);for(const child of node.elements??node.alternatives??[])inspect(child,rule);}
for(const rule of ast.rules)inspect(rule.expression,rule.name);assert.equal(seen.size,3);bindings.sort((a,b)=>a.start-b.start);
// Only exact fixed reviewed actions are present in this generated closure.
const parser=peggy.generate(closure,{allowedStartRules:starts});
const inputs=new Set(['','A','ABC','Foo_Bar','foo$9','_','_9','$','1abc','TRUE','SELECT','NULL','user','select','é','É','Ä','雪','😀','\ud800','\udfff','A\ud800Z','A😀Z','K','ſ','AKZ','a-b','a.b','a b','a\0b','a\t','""','"x"','"ABC"','"Select"','"a""b"','""""','"""','"a b"','"a.b"','"a\\b"','"a\0b"','"\n"','"😀"','"\ud800"','"a"x','"a""','"a" "b"']);
for(let code=0;code<128;code++){const ch=String.fromCharCode(code);inputs.add(ch);inputs.add('A'+ch+'Z');inputs.add('"'+ch+'"');}
let state=0xd1cba751;const pick=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return(state>>>16)%n};const alphabet=['a','Z','_','$','1',' ','"','""','\\','\0','\r','\n','雪','😀','\ud800','\udfff','É','K'];
for(let i=0;i<160;i++){let body='',n=pick(12);for(let j=0;j<n;j++)body+=alphabet[pick(alphabet.length)];inputs.add(body);inputs.add('"'+body+'"');if(i%7===0)inputs.add('"'+body);}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));const cases=[];
for(const start of starts)for(const input of inputs){try{const value=parser.parse(input,{startRule:start});assert.equal(typeof value,'string');cases.push({start,units:units(input),value:units(value)});}catch(error){if(!(error instanceof parser.SyntaxError))throw error;cases.push({start,units:units(input)});}}
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';const groups=[];for(let i=0;i<cases.length;i+=64)groups.push(cases.slice(i,i+64));
let blood='// Exact independent Peggy 5.1.1 PostgreSQL name-rule oracle; do not hand edit.\nnamespace wood.lang.postgres.lex\npriv struct NameCase{start:u8,input:Vec<u16>,value:Option<Vec<u16>>}\n';
blood+='priv fn name_case_groups()->u64{'+groups.length+'u64}\npriv fn name_cases(group:u64)->Vec<NameCase>{match group{\n';groups.forEach((g,i)=>blood+='    '+i+'u64=>name_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';groups.forEach((g,i)=>blood+='priv fn name_group_'+i+'()->Vec<NameCase>{[\n'+g.map(c=>'    NameCase{start:'+starts.indexOf(c.start)+'u8,input:'+arr(c.units)+',value:'+(c.value?'.Some('+arr(c.value)+')':'.None')+'},').join('\n')+'\n]}\n');
const origin={revision,peggyVersion:peggy.VERSION,path,blob:expected,starts,rules,closureSha256:sha(closure),reviewedBindings:bindings};const json=JSON.stringify({revision,peggyVersion:peggy.VERSION,closureSha256:sha(closure),cases},null,2)+'\n';const dir=dirname(fileURLToPath(import.meta.url));
for(const[file,out] of [[resolve(dir,'identifier.peggy'),closure],[resolve(dir,'bindings.json'),JSON.stringify({version:2,bindings},null,2)+'\n'],[resolve(dir,'origin.json'),JSON.stringify(origin,null,2)+'\n'],[resolve(dir,'cases.json'),json],[resolve(dir,'../../pkg/lang/postgres/lex/name_reference.blood'),blood]]){if(mode==='--write')writeFileSync(file,out);else assert.equal(readFileSync(file,'utf8'),out);}
console.log(JSON.stringify({rules:6,actions:3,cases:cases.length,accepted:cases.filter(c=>c.value).length,rejected:cases.filter(c=>!c.value).length,byStart:Object.fromEntries(starts.map(s=>[s,{cases:cases.filter(c=>c.start===s).length,accepted:cases.filter(c=>c.start===s&&c.value).length}])),closureSha256:sha(closure),jsonSha256:sha(json),bloodSha256:sha(blood)}));
