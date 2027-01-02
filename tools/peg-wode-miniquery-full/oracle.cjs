'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');

const [wode, peggyPath, mode = '--check', suite = 'full'] = process.argv.slice(2);
assert(wode && peggyPath);
assert(['--check','--write'].includes(mode));
assert(['main','full'].includes(suite));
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
const names = suite==='main'?closure('Main'):new Set(rules.keys());
assert.equal(ast.rules.length,53);
assert.equal(names.size,suite==='main'?45:53);
assert.equal(closure('Main').size,45);
const startRules = suite==='main'?['Main','QueryExpr']:['Main','QueryExpr','AliasExpr','Exprs','JsonRef','ilike','rlike','as','count','__'];
for(const n of startRules) for(const dep of closure(n))assert(names.has(dep));
const sequence = ast.rules.filter(r=>names.has(r.name));
// Main remains the original default start.
assert.equal(sequence[0].name,'Main');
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
    ruleCount:53,closureRuleCount:names.size,excluded,allowedStartRules:startRules,slices,fixtureSha256:sha(fixture),
    initializers,referenceInitSha256:sha(init),upstreamTests:{path:testPath,blob:blob(testPath),sha256:sha(ts),selected:golden.length}};

// Compute lexical manifest precisely from the Peggy AST: sequence labels
// become visible after their child; groups and choices do not export labels.
// Existing Values nested repetition scopes inherit the preceding labels.
const actionNames={
 AliasExpr:'hook_alias',__:'hook_nonempty_space',OrExpr:'hook_chain',AndExpr:'hook_chain',AdditiveExpr:'hook_chain',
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
  if(v===undefined)return {t:'undefined'};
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
    case 'alias':keys(v,['type','expr','alias']);return tag('alias',normalize(v.expr),text(v.alias));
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

// Reuse the complete previous independent Expr corpus. The wrapper must
// preserve its outcomes and exact typed captures, including numeric bits.
const priorPath=path.resolve(__dirname,'../peg-wode-miniquery-expr/corpus.json');
const priorRaw=fs.readFileSync(priorPath,'utf8');
assert.equal(sha(priorRaw),'9e57cd95694efb89ea5d3a7196af5e7f2a76e373e88a4682c9b280a8464bd0f0');
const prior=JSON.parse(priorRaw);
const expressions=prior.cases.filter(c=>c.start===0);
assert.equal(expressions.length,272);
const priorInputs=expressions.map(c=>String.fromCharCode(...c.units));
for(const c of expressions)for(const startRule of ['Main','QueryExpr']){
  const input=String.fromCharCode(...c.units);
  assert.deepEqual(run(original,input,startRule),c.expected,{input,startRule});
  assert.deepEqual(run(closureParser,input,startRule),c.expected,{input,startRule});
}
const wrapperEdges=['a AS b','a as b','a as','a trailing','a ;','a /*x*/ b',
  'a LIKE \'x\' trailing','a ILIKE \'x\'','a RLIKE \'x\'',
  'case when true then case when false then 1 else 2 end',
  'case when true then case when false then 1 else 2 end end trailing'];
const wrapInputs=[...new Set([...priorInputs,...wrapperEdges])];
const perRule={
 Main:new Set(suite==='main'?wrapInputs:[...golden.map(g=>g.input),
    '','a AND b OR c','case when true then 1 else 2 end','a =','a in [a+1]',
    'f(a.b) + 2','a like b','a = b = c',"a = '\\ud800'"]),
 QueryExpr:new Set(suite==='main'?wrapInputs:['','a','  a+b ','a OR b','false','a is null',
    '(a = 1) = TRUE','a not in [1,]','a+','a is x','1 && 2','case when true then 1 end']),
 AliasExpr:new Set(['','a','a AS x','a as x','a As x','a aS x','a AS AND','a AS x.y','a AS x trailing',
    'a/*x*/AS/*x*/z','a--x\\nAS q','a+b AS sum','a AND b AS result','(a OR b) AS matches',
    'case when true then 1 else 2 end AS result','a AS','a as 1','1 IS NULL AS n','f(a.b) AS f']),
 Exprs:new Set(['','a','a,','a, ','a,b','a,b,','a,,b','a, /*x*/ b','a, --x\\nb','a + 2, b AND c',
    '(a OR b), case when true then 1 end,','a AS b','a, f(1,2)','[1,2],x','a,b, ','a , b  ,',
    'a ,','a,/*open','a, b > 1','-0, true, null']),
 JsonRef:new Set(['','a','a-> "x"','a->"x"','a->>"x"',"a->'x'->>'y'",'a.b->"x"','a->""',
    'a->"😀"','a->"\\ud800"','a->x','a ->"x"','a->>"x"->','a->"x" trailing','a->>"x"->"y"']),
 ilike:new Set(['ilike','ILIKE','Ilike','ILIKE1','ilike_','ilikeX','ilike ','','ILIKE😀']),
 rlike:new Set(['rlike','RLIKE','Rlike','RLIKE1','rlike_','rlikeX','rlike ','','RLIKE😀']),
 as:new Set(['as','AS','As','aS','AS1','as_','asX','as ','','AS😀']),
 count:new Set(['count','COUNT','Count','cOuNt','COUNT1','count_','countX','count ','','COUNT😀']),
 __:new Set(['',' ','\\t','\\r\\n','/*x*/','--x','--x\\n','--x\\r','/*x*/ --x\\n ',
     '/*open','a',' /*x*/a','/*a*b*/','\\u00a0']),
};
const cases=[];
for(const startRule of startRules)for(const input of perRule[startRule]){
  const expected=run(original,input,startRule);assert.deepEqual(run(closureParser,input,startRule),expected,{startRule,input});
  cases.push({start:startRules.indexOf(startRule),units:units(input),expected});
}
for(const g of golden)assert(run(original,g.input,'Main').ok, g.input);
const counts=startRules.map((start,i)=>({start,accepted:cases.filter(c=>c.start===i&&c.expected.ok).length,rejected:cases.filter(c=>c.start===i&&!c.expected.ok).length}));
const json=v=>JSON.stringify(v,null,2)+'\n';
const corpus=JSON.stringify({peggy:peggy.VERSION,allowedStarts:startRules,goldens:golden,priorExprSha256:sha(priorRaw),counts,cases})+'\n';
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
const fixtureCases=suite==='main'?cases.filter(c=>c.start===0):cases;
if(suite==='main'){
  const queryCases=cases.filter(c=>c.start===1).map(c=>({...c,start:0}));
  assert.deepEqual(queryCases,fixtureCases);
}
const groups=[];for(let i=0;i<fixtureCases.length;i+=32)groups.push(fixtureCases.slice(i,i+32));
let blood='namespace wood.examples.peg_wode_miniquery_'+suite+'_generated\n\npriv struct ExpectedCase{start:u8,input:Vec<u16>,value:Option<Capture>}\n';
blood+='priv fn expected_groups()->u64{'+groups.length+'u64}\npriv fn expected_cases(group:u64)->Vec<ExpectedCase>{\n    match group{\n';
groups.forEach((g,i)=>blood+='        '+i+'u64=>expected_group_'+i+'(),\n');blood+='        _=>[],\n    }\n}\n';
groups.forEach((g,i)=>{blood+='priv fn expected_group_'+i+'()->Vec<ExpectedCase>{[\n';for(const c of g)blood+='    ExpectedCase{start:'+c.start+'u8,input:'+arr(c.units)+',value:'+(c.expected.ok?'.Some('+capture(c.expected.v)+')':'.None')+'},\n';blood+=']}\n';});
const data={'expected.blood':blood,'origin.json':json(origin),'capture.peggy':fixture,'reference_init.peggy':init,'bindings.json':json({version:2,bindings}),'corpus.json':corpus};
for(const [name,content] of Object.entries(data)){
  const target=name==='expected.blood'
    ?path.resolve(__dirname,'../../examples/peg-wode-miniquery-'+suite+'-generated/expected.blood')
    :path.resolve(__dirname,'../peg-wode-miniquery-'+suite,name);
  if(mode==='--write')fs.writeFileSync(target,content);else assert.equal(fs.readFileSync(target,'utf8'),content,name);
}
console.log(JSON.stringify({rules:names.size,excluded,bindings:bindings.length,goldens:golden.length,cases:cases.length,counts,hashes:Object.fromEntries(Object.entries(data).map(([n,c])=>[n,sha(c)]))},null,2));
