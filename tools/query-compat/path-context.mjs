// Pinned Wode direct path and document-context semantic references; no
// parser, regex, user function or search callback execution.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const [checkout,mode='--check']=process.argv.slice(2);assert(checkout&&['--check','--write'].includes(mode));
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const root=resolve(checkout,'packages/wener-miniquery');
const blobs={
 'src/doc/lowerDocumentQuery.ts':'9c0a5c2ddd19b97793f840a8b6fd3ff56460a81e',
 'src/doc/documentQueryToExpr.ts':'840d11477e271963784a04a4da80c45716a17998',
 'src/doc/eval/compileDocumentPredicate.ts':'4651559491c5d86a9d3248e22b45ced875ba7fe3',
 'src/ast/formatQuery.ts':'74d4762dc0098c40872c61ebe8a41e29609159bf',
 'src/ast/queryText.ts':'bdaa29077d1228f73d6fb9b09f00ad396213ffa3',
 'src/eval/index.ts':'1f79a9726db78b0c687fd9101c2ec9720a1e63ea',
 'src/eval/compileExpression.ts':'0e631176de8897a5130fc542a5eccfbaa826218a',
 'src/eval/values.ts':'bd859e4ea46c750c1179b1f1c30c22a2d8d925bb',
 'src/eval/like.ts':'b62ad2e6b72e2cbe2670000f9f31a749b625c218',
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
const {compileExpression,compilePredicate}=await import(pathToFileURL(resolve(root,'src/eval/compileExpression.ts')).href);
const {lowerDocumentQuery}=await import(pathToFileURL(resolve(root,'src/doc/lowerDocumentQuery.ts')).href);
const {documentQueryConditions}=await import(pathToFileURL(resolve(root,'src/doc/documentQueryToExpr.ts')).href);
const {compileDocumentPredicate}=await import(pathToFileURL(resolve(root,'src/doc/eval/compileDocumentPredicate.ts')).href);
const paths=[['a'],['a','b'],['a.b'],['a','0'],['a','length'],['constructor'],['constructor','x'],['__proto__','x'],['toString'],['hasOwnProperty'],['a','constructor'],['a','__proto__'],['a','hasOwnProperty'],['😀','é'],['😀'],['a','b','c'],['missing']];
// JSON.parse deliberately creates own __proto__/constructor properties;
// object-literal magic setters or accessor side effects are not used.
const pathRows=[
 '{}','{"a":null}','{"a":false}','{"a":1}','{"a":"x😀"}','{"a":[]}','{"a":[{"b":1}]}',
 '{"a":{"b":null}}','{"a":{"b":{"c":true}}}','{"a.b":9,"a":{"b":2}}','{"a.b":null}',
 '{"constructor":{"x":1},"__proto__":{"x":2},"toString":"own","hasOwnProperty":false}',
 '{"a":{"constructor":null,"__proto__":"own","hasOwnProperty":7}}','{"a":{"0":7,"length":5}}',
 '{"😀":{"é":"😀"}}','{"a":{"b":[]}}','{"a":{"b":{"c":null}},"a.b":true}',
];
// Wode public evaluation folds missing and null. Independently classify
// presence via own-key walk of plain JSON data, and assert the collapsed
// result against actual compileExpression(ref), not an inferred evaluator.
function presence(row,path){
 let value=row;
 for(const key of path){
  if(value===null||typeof value!=='object'||Array.isArray(value)||!Object.hasOwn(value,key))return {kind:'Missing',value:null};
  value=value[key];
 }
 return {kind:value===null?'Null':'Value',value};
}
const bits=new DataView(new ArrayBuffer(8));
function scalar(value){
 if(value===null)return {kind:'Null'};
 if(typeof value==='boolean')return {kind:'Bool',value};
 if(typeof value==='number'){bits.setFloat64(0,value);return {kind:'Number',bits:bits.getBigUint64(0).toString(16).padStart(16,'0')}}
 if(typeof value==='string')return {kind:'Text',value};
 return {kind:'Document'};
}
function readExpected(run,row){
 try{return scalar(run(row))}catch(e){
  assert(e instanceof TypeError);
  if(e.message.includes('LENGTH requires a string or array'))return {kind:'LengthOperand'};
  if(e.message.includes('logical operands must be boolean or NULL'))return {kind:'NonBoolean'};
  throw e;
 }
}
const matrix=paths.map(path=>{
 const expr={type:'ref',value:path},read=compileExpression(expr),predicate=compilePredicate(expr),length=compileExpression({type:'func',name:'LENGTH',args:[expr]});
 const test=target=>compilePredicate({type:'compare',op:'IS',left:expr,right:{type:'literal',value:target}});
 const isNull=test(null),isTrue=test(true),isFalse=test(false);
 return pathRows.map(source=>{
  const row=JSON.parse(source),present=presence(row,path),value=read(row);
  assert.deepEqual(value,present.value);
  return {presence:present.kind,raw:present.kind==='Value'?JSON.stringify(present.value):'',value:scalar(value),matches:readExpected(predicate,row),length:readExpected(length,row),isNull:isNull(row),isTrue:isTrue(row),isFalse:isFalse(row)};
 });
});
for(const path of [[],[''],['a','']])assert.throws(()=>compileExpression({type:'ref',value:path}),/non-empty|paths require/);
const q=(id,value)=>({id,input:JSON.stringify(value)});
const queries=[
 q('root-disabled',{$text:{$$disable:true,bad:true},a:1}),
 q('relative-or-disabled',{a:{$or:[{$text:{$$disable:true}},{$gt:1}]}}),
 q('relative-and-disabled',{a:{$and:[{$text:{$$disable:true,bad:true}},{$gt:1}]}}),
 q('relative-nor-disabled',{a:{$nor:[{$text:{$$disable:true}},{$gt:1}]}}),
 q('relative-only-disabled',{a:{$or:[{$text:{$$disable:true}}]}}),
 q('relative-named-disabled',{a:{$or:{off:{$text:{$$disable:true}},on:{$gt:1}}}}),
 q('relative-empty-or',{a:{$or:[{$text:{$$disable:true}},{}]}}),
 q('relative-empty-nor',{a:{$nor:[{$text:{$$disable:true}},{}]}}),
 q('nested-relative',{profile:{age:{$or:[{$text:{$$disable:true}},{$gte:18}]}}}),
 q('root-group-disabled',{$or:[{$text:{$$disable:true}},{a:1}]}),
 q('relative-not-group',{a:{$not:{$or:[{$text:{$$disable:true}},{$gt:1}]}}}),
 q('relative-group-and-other-field',{a:{$or:[{$text:{$$disable:true}},{$gt:1}],$ne:3},b:1}),
];
const contextRows=[{}, {a:null}, {a:-1}, {a:0}, {a:1}, {a:2}, {a:3,b:1}, {a:2,b:1}, {a:2,b:0}, {profile:{age:17}},{profile:{age:18}},{profile:{age:null}}];
const context=queries.map(entry=>{
 const query=JSON.parse(entry.input),expr=lowerDocumentQuery(query),pred=compileDocumentPredicate(query);
 const read=expr===undefined?()=>true:compileExpression(expr);
 const truth=contextRows.map(row=>{const v=read(row);assert(v===null||typeof v==='boolean');return v===null?'U':v?'T':'F'}).join('');
 const matches=contextRows.map(row=>pred(row)?'T':'F').join('');assert.equal(matches,truth.replaceAll('U','F'));
 return {...entry,truth,matches,conditions:documentQueryConditions(query).length};
});
const rejected=[
 q('direct-field-disabled',{a:{$text:{$$disable:true}}}),
 q('direct-field-active',{a:{$text:{$search:'x'}}}),
 q('relative-active',{a:{$or:[{$text:{$search:'x'}},{$gt:1}]}}),
 q('relative-nested-direct-field-disabled',{a:{$or:[{b:{$text:{$$disable:true}}},{$gt:1}]}}),
 q('field-not-direct-disabled',{a:{$not:{$text:{$$disable:true}}}}),
 q('root-active',{$text:{$search:'x'}}),
].map(entry=>{assert.throws(()=>compileDocumentPredicate(JSON.parse(entry.input)),/\$text/);assert.throws(()=>documentQueryConditions(JSON.parse(entry.input)),/\$text/);return entry});
const json=JSON.stringify({revision,blobs,paths,pathRows,matrix,contextRows,context,rejected},null,2)+'\n';
const raw=s=>'r#"'+s+'"#';
function expected(x){
 if(x.kind==='Bool')return `.Bool{value:${x.value}}`;
 if(x.kind==='Number')return `.Number{bits:${BigInt('0x'+x.bits)}u64}`;
 if(x.kind==='Text')return `.Text{value:${JSON.stringify(x.value)}}`;
 return '.'+x.kind;
}
let pathsBlood=`// Generated from pinned Wode direct refs and independent own-key presence walk.
namespace wood.query.eval
@derive(Copy,Eq) priv enum PathPresenceExpected{Missing,Null,Value}
priv enum PathValueExpected{Null,Bool{value:bool},Number{bits:u64},Text{value:str},Document,NonBoolean,LengthOperand}
priv struct PathCaseExpected{presence:PathPresenceExpected,raw:str,value:PathValueExpected,matches:PathValueExpected,length:PathValueExpected,is_null:bool,is_true:bool,is_false:bool}
priv fn path_reference_rows()->Vec<str>{[${pathRows.map(raw).join(',')}]}
priv fn path_reference_paths()->Vec<Vec<str>>{[${paths.map(p=>'['+p.map(JSON.stringify).join(',')+']').join(',')}]}
priv fn path_reference_cases(index:u64)->Vec<PathCaseExpected>{match index{\n${matrix.map((_,i)=>`    ${i}u64=>path_reference_group_${i}(),`).join('\n')}\n    _=>[],\n}}\n`;
for(const [i,group] of matrix.entries())pathsBlood+=`priv fn path_reference_group_${i}()->Vec<PathCaseExpected>{[\n${group.map(c=>`    PathCaseExpected{presence:.${c.presence},raw:${raw(c.raw)},value:${expected(c.value)},matches:${expected(c.matches)},length:${expected(c.length)},is_null:${c.isNull},is_true:${c.isTrue},is_false:${c.isFalse}},`).join('\n')}\n]}\n`;
const contextBlood=`// Generated from pinned actual Wode logical query vs field operator contexts.
namespace wood.query.doc
priv struct SearchContextCase{input:str,truth:str,matches:str,conditions:u64}
test "disabled text search in logical groups is skipped but direct field semantics are retained" {
    let rows=[${contextRows.map(x=>raw(JSON.stringify(x))).join(',')}]
    let cases=[\n${context.map(c=>`        SearchContextCase{input:${raw(c.input)},truth:${JSON.stringify(c.truth)},matches:${JSON.stringify(c.matches)},conditions:${c.conditions}u64},`).join('\n')}\n    ]
    for c in cases{
        let query=wood.json.parse(c.input)?
        let clauses=conditions(query)?
        assert clauses.len()==c.conditions
        let program=wood.query.eval.compile_value(.Predicate{expression:Box.new(lower(query)?)})?
        let legacy=compile(query)?
        for i in 0u64..rows.len(){
            let row=wood.json.parse(rows[i])?
            let value=program.evaluate(row)?
            let truth=match value{.Null=>85u8,.Bool{value:flag}=>if flag{84u8}else{70u8},_=>0u8}
            assert truth==c.truth.byte(i)
            let matched=if program.matches(row)?{84u8}else{70u8}
            let previous=if legacy.matches(row)?{84u8}else{70u8}
            assert matched==c.matches.byte(i)&&previous==matched
        }
    }
}
test "active text and direct field text still refuse explicitly" {
    for input in [${rejected.map(c=>raw(c.input)).join(',')}]{
        let query=wood.json.parse(input)?
        let result:Result<wood.query.expr.Expr,Error> =try lower(query)
        let inspected:Result<Vec<wood.query.expr.Expr>,Error> =try conditions(query)
        assert result is .Err{error:.UnsupportedOperator{operator:r#"$text"#,..}}
        assert inspected is .Err{error:.UnsupportedOperator{operator:r#"$text"#,..}}
    }
}
`;
const folder=dirname(fileURLToPath(import.meta.url));
for(const [file,text] of [[resolve(folder,'path-context.json'),json],[resolve(folder,'../../pkg/query/eval/path_reference.blood'),pathsBlood],[resolve(folder,'../../pkg/query/doc/search_context_tests.blood'),contextBlood]]){
 if(mode==='--write')writeFileSync(file,text);else assert.equal(readFileSync(file,'utf8'),text);
}
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
console.log(JSON.stringify({paths:paths.length,pathRows:pathRows.length,pathCells:paths.length*pathRows.length,contextQueries:context.length,contextRows:contextRows.length,contextTruthPredicateChecks:context.length*contextRows.length*2,rejected:rejected.length,jsonSha256:sha(json),pathBloodSha256:sha(pathsBlood),contextBloodSha256:sha(contextBlood)}));
