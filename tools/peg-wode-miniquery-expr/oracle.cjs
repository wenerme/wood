'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');

const [wode, peggyPath, mode = '--check'] = process.argv.slice(2);
assert(wode && peggyPath);
assert(['--check','--write'].includes(mode));
const peggy = require(path.resolve(peggyPath));
assert.equal(peggy.VERSION, '5.1.1');
const commit = '52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const grammarPath = 'packages/wener-miniquery/src/ast/parser.peggy';
const testPath = 'packages/wener-miniquery/src/ast/ast.test.ts';
const readGit = p => execFileSync('git', ['-C', wode, 'show', commit+':'+p], {encoding:'utf8'});
const blob = p => execFileSync('git',['-C',wode,'rev-parse',commit+':'+p],{encoding:'utf8'}).trim();
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const source = readGit(grammarPath);
assert.equal(blob(grammarPath), '6a08d3732a3ead3908cd5f7d8099400bce44aea2');
const ast = peggy.parser.parse(source);
const rules = new Map(ast.rules.map(r => [r.name,r]));
function refs(node,out) {
  if (!node || typeof node !== 'object') return;
  if(node.type==='rule_ref') out.add(node.name);
  for(const [k,v] of Object.entries(node)) if(k!=='location') refs(v,out);
}
function closure(root) {
  const names=new Set([root]);
  for(const n of names) refs(rules.get(n).expression,names);
  return names;
}
const names = closure('Expr');
assert.equal(ast.rules.length,53);
assert.equal(names.size,43);
assert.equal(closure('Main').size,45);
const startRules = ['Expr','OrExpr','AndExpr','NotExpr','ComparisonExpr','ComparisonRightExpr'];
for(const n of startRules) assert.deepEqual(new Set(closure(n)),names);
const sequence = ast.rules.filter(r=>names.has(r.name));
// Expr is first of the retained source rules, preserving its default start.
assert.equal(sequence[0].name,'Expr');
const slices=[];
let fixture='';
for(const rule of sequence) {
  const start=rule.location.start.offset,end=rule.location.end.offset;
  const bytes=source.slice(start,end);
  slices.push({rule:rule.name,start,end,fixtureStart:fixture.length,
    fixtureEnd:fixture.length+bytes.length,sha256:sha(bytes)});
  fixture+=bytes;
}
const initializers=[ast.topLevelInitializer,ast.initializer].map((n,i)=>{
  const start=n.location.start.offset,end=n.location.end.offset;
  return {kind:i===0?'global':'per-parse',start,end,sha256:sha(source.slice(start,end))};
});
const init=initializers.map(i=>source.slice(i.start,i.end)).join('');
const actualFixtureAst=peggy.parser.parse(fixture);
assert.equal(actualFixtureAst.initializer,null);
assert.equal(actualFixtureAst.topLevelInitializer,null);
const excluded=ast.rules.filter(r=>!names.has(r.name)).map(r=>r.name);
const ts=readGit(testPath);
const golden=[];
// Read only fixed quoted strings in three pinned literal arrays, never execute TS.
for(const [name,section,pattern] of [
  ['DemoQueryExamples',ts.split('export const DemoQueryExamples = [')[1].split('\n];')[0],/^\s*'([^'\\]*)',\s*$/gm],
  ['SupportedQueryExamples',ts.split('const SupportedQueryExamples = [')[1].split('\n];')[0],/^\s*'([^'\\]*)',\s*$/gm],
  ['EvalExamples',ts.split('const EvalExamples:')[1].split('\n];')[0],/^\s*\['([^'\\]*)'(?:,.*?)?\],\s*$/gm],
]){
  for(const m of section.matchAll(pattern)) golden.push({group:name,input:m[1]});
}
assert.equal(golden.filter(g=>g.group==='DemoQueryExamples').length,13);
assert.equal(golden.filter(g=>g.group==='SupportedQueryExamples').length,6);
assert.equal(golden.filter(g=>g.group==='EvalExamples').length,29);
const origin={repository:'https://github.com/wenerme/wode',commit,path:grammarPath,blob:blob(grammarPath),
    ruleCount:53,closureRuleCount:43,excluded,allowedStartRules:startRules,slices,fixtureSha256:sha(fixture),
    initializers,referenceInitSha256:sha(init),upstreamTests:{path:testPath,blob:blob(testPath),sha256:sha(ts),selected:golden.length}};

// Compute lexical manifest precisely from the Peggy AST: sequence labels
// become visible after their child; groups and choices do not export labels.
// Existing Values nested repetition scopes inherit the preceding labels.
const actionNames={
 OrExpr:'hook_chain',AndExpr:'hook_chain',AdditiveExpr:'hook_chain',
 MultiplicativeExpr:'hook_chain',NotExpr:'hook_unary',ComparisonExpr:'hook_comparison',
 ComparisonRightExpr:'hook_comparison_right',CaseExpr:'hook_case',CaseWhenThen:'hook_case_when',
 CaseElse:'hook_case_else',FunctionCall:'hook_function_call',List:'hook_list',
 ref:'hook_ref',name:'hook_name',bare_name:'hook_bare',
 int:'hook_number',float:'hook_number',string:'hook_string',null:'hook_null',bool:'hook_bool',
 _:'hook_space'
};
const bindings=[];
function scan(n,env,rule) {
  if(!n || typeof n!=='object') return;
  if(n.type==='action'||n.type==='semantic_not'||n.type==='semantic_and'){
    const labels=n.type==='action'?scan(n.expression,[...env],rule):env;
    const start=n.codeLocation.start.offset-1,end=n.codeLocation.end.offset+1;
    assert.equal(fixture.slice(start,end),'{'+n.code+'}');
    let function_name=actionNames[rule]??('hook_keyword_'+rule);
    if(n.type==='semantic_not')function_name='hook_reserved';
    if(rule==='Values') function_name=n.code.includes('next ||')?'hook_values':n.code.includes('...b')?'hook_values_middle':'hook_values_tail';
    if(rule==='ComparisonRightExpr'&&n.code.includes('items: [a, b]')) function_name='hook_comparison_between';
    bindings.push({kind:n.type==='action'?'action':n.type==='semantic_not'?'negative_predicate':'positive_predicate',
      start,end,expected_body:n.code,function_name,labels});
    return env;
  }
  if(n.type==='sequence'){
    let scope=[...env];
    for(const e of n.elements)scope=scan(e,scope,rule);
    return scope;
  }
  if(n.type==='labeled'){
    scan(n.expression,[...env],rule);
    return n.label?[...env,n.label]:env;
  }
  if(n.type==='choice'){
    for(const a of n.alternatives)scan(a,[...env],rule);
    return env;
  }
  if(n.expression)scan(n.expression,[...env],rule);
  if(n.delimiter)scan(n.delimiter,[...env],rule);
  return env;
}
for(const r of actualFixtureAst.rules)scan(r.expression,[],r.name);
bindings.sort((a,b)=>a.start-b.start);

// Domain-tagged exact normalization is compatible with the existing Values
// oracle for value nodes. Preserve absent CASE else explicitly and binary64
// bits, including Infinity and -0. Reject unexpected shape rather than drop.
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
const text=s=>({t:'text',v:units(s)}),list=v=>({t:'list',v}),integer=v=>({t:'int',v});
const bitTag=n=>{const a=new DataView(new ArrayBuffer(8));a.setFloat64(0,n,false);return list([text('f64'),...Array.from({length:4},(_,i)=>integer(a.getUint16(i*2,false)))]);};
const tag=(name,...items)=>list([text(name),...items]);
const keys=(v,expected)=>assert.deepEqual(Object.keys(v).sort(),expected.slice().sort());
function normalize(v){
  if(Array.isArray(v))return list(v.map(normalize));
  if(v===null)return {t:'null'};
  if(typeof v==='string')return text(v);
  if(typeof v==='boolean')return tag('bool',integer(+v));
  if(typeof v==='number')return bitTag(v);
  assert(v && typeof v==='object');
  switch(v.type){
    case 'literal':keys(v,['type','value']);return tag('literal',normalize(v.value));
    case 'ref':keys(v,['type','value']);return tag('ref',normalize(v.value));
    case 'list':keys(v,['type','items']);return tag('list',normalize(v.items));
    case 'func':keys(v,['type','name','args']);return tag('func',text(v.name),normalize(v.args));
    case 'compare':case 'binary':keys(v,['type','op','left','right']);return tag(v.type,text(v.op),normalize(v.left),normalize(v.right));
    case 'logic':keys(v,['type','op','exprs']);return tag('logic',text(v.op),normalize(v.exprs));
    case 'unary':keys(v,['type','op','expr']);return tag('unary',text(v.op),normalize(v.expr));
    case 'case':{
      const hasElse=Object.hasOwn(v,'else');
      keys(v,['type','condition','cases',...(hasElse?['else']:[])]);
      return tag('case',normalize(v.condition),normalize(v.cases),hasElse?normalize(v.else):{t:'undefined'});
    }
    case undefined:
      if(Object.hasOwn(v,'when')){keys(v,['when','then']);return tag('when',normalize(v.when),normalize(v.then));}
      keys(v,['op','right']);return tag('comparison_right',text(v.op),normalize(v.right));
    default:throw Error('Unsupported actual node '+v.type);
  }
}
const original=peggy.generate(source,{allowedStartRules:startRules});
const closureParser=peggy.generate(init+'\n'+fixture,{allowedStartRules:startRules});
function run(parser,input,startRule){
  try{return {ok:true,v:normalize(parser.parse(input,{startRule}))};}
  catch(e){if(e instanceof parser.SyntaxError)return {ok:false};throw e;}
}

const base = [
  '', ' ', 'a', '1', '--comment', 'a =', 'a = b = c', 'a = b', 'a==b','a===b','a!=b','a<>b',
  'a<@b','a@>b','a~b','a<b','a<=b','a>b','a>=b',
  'a in []','a in ()','a IN [1,2,]','a not in [true,null,a.b]',
  'a in [1+2]', 'a between 1 and 3','a not between -0 and 2','a between 1+2 and 3',
  'a is TRUE','a is not FALSE','a IS NULL','a is not null','a is b','a is nullValue',
  "a like '%x%'","a not LIKE 'x%'",'a like b','a ilike "x"','a rlike "x"',
  'a AND b AND c','a OR b OR c','a AND (b AND c)','a OR (b OR c)','a AND b OR c','a OR b AND c',
  'a && b || c','a&&b','a&& b','a||b','a|| b', 'NOT a AND b','NOT NOT a','!!a','!a!=b','a XOR b',
  'a And b','a ORb','a or b','a AND --comment\n b','a/*x*/AND/*x*/b','(a = 1) = TRUE','(a=1)+2',
  '1+2*3','(1+2)*3','1+2+3','10-3-2','10/2/5','1%2*3','1+-2','1 - -2','-x','1e2','1+.',
  'case when 1=1 then 1 end','CASE WHEN 1=0 THEN 1 ELSE 2 END','case a when 1 then "A" when 2 then "B" else "" end',
  'case when true then case when false then 1 else 2 end end','case when true then 1 else null end',
  'case when then 1 end','case a end','case when true then 1','case when true then 1 else end','Case when true then 1 end',
  'f()','f(1,2,)','f([1,2])','f(a+1)','f(a.b) + 2','a in [f()]','[1,2,]','(1,2)','((a))','(a OR b',
  'a.b.c = true', 'a/*x*/.b = null','nullable = trueValue','a = -0','a = .1','a = 9007199254740993',
  "a = '😀'","a = '\ud800'","a = '\udc00'", 'a = '+'9'.repeat(309),
];
const expressionInputs=new Set([...golden.map(g=>g.input),...base]);
const operands=['a','-0','true','null',"\'x\'",'a.b','f(1,2)','(a+2)'];
const operators=['=','<>','<@','@>','>=','!=','~','and','or','&&','||','+','-','*','/','%'];
for(const [i,l] of operands.entries())for(const [j,op] of operators.entries()){
  const r=operands[(i+j+1)%operands.length];
  expressionInputs.add(l+' '+op+' '+r);
}
const perRule={
 Expr:expressionInputs,
 OrExpr:new Set(['a OR b','a AND b OR c','a OR b OR c','a OR (b OR c)','a || c','a OR','a or b and c','a OR b ',' a OR b']),
 AndExpr:new Set(['a AND b','a AND b AND c','a AND (b AND c)','NOT a AND b','a OR b','a AND','a && b','a AND b ',' a AND b']),
 NotExpr:new Set(['NOT a','!!a','!a!=b','not not a','! = a','NOT a AND b','not','!','a','(a OR b)']),
 ComparisonExpr:new Set(['a = b','a in []','a BETWEEN 1 AND 2','a IS NOT NULL',"a LIKE 'x%'",'a = b = c','(a=1)=TRUE','a+2 > b*3']),
 ComparisonRightExpr:new Set(['',' = b','= b','>= 1','IN []','NOT IN [1,2,]','between a and b','NOT BETWEEN 1 AND 2','IS NOT TRUE','IS NULL',"NOT LIKE 'x%'",'LIKE b','IN [a+1]','IS X','BETWEEN 1 AND','==a','<@b','@>b','~b']),
};
const cases=[];
for(const startRule of startRules)for(const input of perRule[startRule]){
  const expected=run(original,input,startRule);assert.deepEqual(run(closureParser,input,startRule),expected,{startRule,input});
  cases.push({start:startRules.indexOf(startRule),units:units(input),expected});
}
for(const g of golden)assert(run(original,g.input,'Expr').ok, g.input);
const counts=startRules.map((start,i)=>({start,accepted:cases.filter(c=>c.start===i&&c.expected.ok).length,rejected:cases.filter(c=>c.start===i&&!c.expected.ok).length}));
const json=v=>JSON.stringify(v,null,2)+'\n';
const corpus=JSON.stringify({peggy:peggy.VERSION,allowedStarts:startRules,goldens:golden,counts,cases})+'\n';
const arr=v=>'['+v.map(x=>x+'u16').join(',')+']';
function capture(v){
  switch(v.t){
    case 'text':return '.Text{units:'+arr(v.v)+'}';
    case 'list':return '.List{items:['+v.v.map(capture).join(',')+']}';
    case 'int':return '.Integer{value:'+v.v+'i64}';
    case 'null':return '.Null';
    case 'undefined':return '.Undefined';
    default:throw Error('Unexpected capture tag '+v.t);
  }
}
const groups=[];for(let i=0;i<cases.length;i+=32)groups.push(cases.slice(i,i+32));
let blood='namespace wood.examples.peg_wode_miniquery_expr_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
blood+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{\n    match group{\n';
groups.forEach((g,i)=>blood+='        '+i+'u64=>expected_group_'+i+'(),\n');blood+='        _=>[],\n    }\n}\n';
groups.forEach((g,i)=>{blood+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n';for(const c of g)blood+='    ExpectedCase{start:'+c.start+'u8,input:'+arr(c.units)+',value:'+(c.expected.ok?'.Some('+capture(c.expected.v)+')':'.None')+'},\n';blood+=']}\n';});
const data={'expected.blood':blood,'origin.json':json(origin),'capture.peggy':fixture,'reference_init.peggy':init,'bindings.json':json({version:2,bindings}),'corpus.json':corpus};
for(const [name,content] of Object.entries(data)){
  const target=name==='expected.blood'
    ?path.resolve(__dirname,'../../examples/peg-wode-miniquery-expr-generated/expected.blood')
    :path.join(__dirname,name);
  if(mode==='--write')fs.writeFileSync(target,content);else assert.equal(fs.readFileSync(target,'utf8'),content,name);
}
console.log(JSON.stringify({rules:names.size,excluded,bindings:bindings.length,goldens:golden.length,cases:cases.length,counts,hashes:Object.fromEntries(Object.entries(data).map(([n,c])=>[n,sha(c)]))},null,2));
