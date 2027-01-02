// Pinned Wode direct document lowering and evaluation, no query text parser,
// JavaScript callbacks or arbitrary query code. This is a JSON-only subset.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const [checkout,mode='--check']=process.argv.slice(2);
assert(checkout&&['--check','--write'].includes(mode));
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const root=resolve(checkout,'packages/wener-miniquery');
const blobs={
 'src/doc/lowerDocumentQuery.ts':'9c0a5c2ddd19b97793f840a8b6fd3ff56460a81e',
 'src/doc/eval/compileDocumentPredicate.ts':'4651559491c5d86a9d3248e22b45ced875ba7fe3',
 'src/eval/index.ts':'1f79a9726db78b0c687fd9101c2ec9720a1e63ea',
 'src/ast/queryText.ts':'bdaa29077d1228f73d6fb9b09f00ad396213ffa3',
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
const {lowerDocumentQuery}=await import(pathToFileURL(resolve(root,'src/doc/lowerDocumentQuery.ts')).href);
const {compileDocumentPredicate}=await import(pathToFileURL(resolve(root,'src/doc/eval/compileDocumentPredicate.ts')).href);
const {compileExpression}=await import(pathToFileURL(resolve(root,'src/eval/compileExpression.ts')).href);
const q=(id,query)=>({id,input:JSON.stringify(query)});
const queries=[
 q('size-zero',{a:{$size:0}}),q('size-one',{a:{$size:1}}),q('size-two',{a:{$size:2}}),q('size-three',{a:{$size:3}}),
 q('size-large',{a:{$size:1e100}}),{id:'size-negative-zero',input:'{"a":{"$size":-0}}'},
 q('all-empty',{a:{$all:[]}}),q('all-null',{a:{$all:[null]}}),q('all-duplicates',{a:{$all:[1,1]}}),
 q('all-numbers',{a:{$all:[1,2]}}),q('all-text',{a:{$all:['1','x']}}),q('all-mixed',{a:{$all:[null,0,true,false,'1']}}),
 {id:'all-signed-zero',input:'{"a":{"$all":[-0,0]}}'},q('all-indexed',{a:{$all:[0,15]}}),
 q('size-all-and',{a:{$size:2,$all:[1]}}),q('size-all-or',{a:{$or:[{$size:0},{$all:[1]}]}}),
 q('size-not',{a:{$not:{$size:1}}}),q('all-not',{a:{$not:{$all:[1]}}}),
 q('size-nor',{a:{$nor:[{$size:0},{$size:2}]}}),q('all-nor',{a:{$nor:[{$all:[1]},{$all:[null]}]}}),
 q('size-field-relative-named',{a:{$or:{empty:{$size:0},contains:{$all:[1]},disabled:{$$disable:true}}}}),
 q('dotted-size',{'profile.tags':{$size:2}}),q('nested-all',{profile:{tags:{$all:[1]}}}),
 q('root-and-mixed',{$and:[{a:{$all:[1]}},{b:1}]}),q('root-or-lazy',{$or:[{b:1},{a:{$size:2}}]}),
 q('root-or-empty',{ $or:[{}, {a:{$all:[1]}}]}),q('root-nor-empty',{$nor:[{}, {a:{$size:1}}]}),
 q('disabled-malformed-size',{a:{$$disable:true,$size:-1}}),q('disabled-malformed-all',{a:{$$disable:true,$all:1}}),
 q('all-null-size-combined',{a:{$size:1,$all:[null]}}),q('metadata-ignored',{a:{$all:[1],$comment:'ignored',$$note:'x'}}),
];
const rows=[
 {},{a:null},{a:false},{a:true},{a:0},{a:1},{a:{}},{a:{length:2}},{a:''},{a:'x'},{a:'😀x'},
 {a:'é'},{a:'👨‍👩‍👧‍👦'},{a:[]},{a:[1]},{a:[2]},{a:[1,2]},{a:[2,1,1]},{a:[null]},
 {a:[1,null]},{a:[true,false]},{a:[0,1,true,false,null,'1']},{a:['1','x']},{a:[[1]]},{a:[{x:1}]},
 {a:[1,{}]},{a:Array.from({length:20},(_,i)=>i)},{a:[...Array.from({length:16},(_,i)=>i),null,true,false,'1']},
 {profile:{tags:[1,2]}},{profile:{tags:[]}}, {profile:{tags:'xy'}},{profile:[{tags:[1,2]}]},
 {b:1,a:{}},{b:1,a:[1]},{b:2,a:[1]},
];
const invalid=[
 q('size-negative',{a:{$size:-1}}),q('size-fraction',{a:{$size:1.5}}),q('size-subnormal',{a:{$size:5e-324}}),
 q('size-string',{a:{$size:'1'}}),q('size-bool',{a:{$size:true}}),q('size-null',{a:{$size:null}}),
 q('size-object',{a:{$size:{}}}),q('size-array',{a:{$size:[]}}),{id:'size-infinite',input:'{"a":{"$size":1e309}}'},
 q('all-scalar',{a:{$all:1}}),q('all-null-invalid',{a:{$all:null}}),q('all-object',{a:{$all:{}}}),
 q('all-nested-array',{a:{$all:[[1]]}}),q('all-nested-object',{a:{$all:[{x:1}]}}),q('all-quotes',{a:{$all:[`both ' and "`]}}),
 q('invalid-path-size',{_id:{$size:1}}),q('invalid-path-all',{end:{$all:[]}}),
 q('root-size',{$size:1}),q('root-all',{$all:[1]}),
 q('invalid-size-under-empty-or',{$or:[{}, {a:{$size:-1}}]}),q('invalid-all-under-empty-or',{$or:[{}, {a:{$all:1}}]}),
];
function outcome(run,row){
 try{const v=run(row);assert(v===null||typeof v==='boolean');return v===null?'U':v?'T':'F'}catch(e){
  assert(e instanceof TypeError);const m=e.message;
  if(m.includes('LENGTH requires a string or array'))return 'L';
  if(m.includes('containment requires two arrays of scalars'))return 'C';
  if(m.includes('requires a scalar value'))return 'S';
  if(m.includes('ordering requires'))return 'I';
  throw e;
 }
}
function lowerError(query){
 try{compileDocumentPredicate(JSON.parse(query.input));assert.fail('Expected rejection: '+query.id)}catch(e){
  const m=e.message;
  if(m.includes('$size requires a non-negative integer'))return 'Size';
  if(m.includes('$all requires an array'))return 'AllList';
  if(m.includes('Unsupported value at'))return 'AllScalar';
  if(m.includes('both quote characters'))return 'AllQuote';
  if(m.includes('Field can not be written'))return 'Field';
  if(m.includes('Unsupported operator $size'))return 'RootSize';
  if(m.includes('Unsupported operator $all'))return 'RootAll';
  throw e;
 }
}
const matrix=queries.map(entry=>{
 const query=JSON.parse(entry.input),expr=lowerDocumentQuery(query);
 const value=expr===undefined?()=>true:compileExpression(expr);
 const predicate=compileDocumentPredicate(query);
 const truth=rows.map(row=>outcome(value,row)).join('');
 const matches=rows.map(row=>outcome(predicate,row)).join('');
 assert.equal(matches,truth.replaceAll('U','F'));
 return {...entry,truth,matches};
});
const rejected=invalid.map(entry=>({...entry,error:lowerError(entry)}));
const json=JSON.stringify({revision,blobs,rows,queries:matrix,rejected},null,2)+'\n';
const raw=v=>'r#"'+v+'"#';
const blood=`// Generated from pinned actual Wode document lowering + evaluator: do not hand edit.
namespace wood.query.doc

priv fn collection_doc_outcome(result:Result<wood.query.expr.Truth,wood.query.eval.Error>)->u8 {
    match result{
        .Ok{value:.True}=>84u8,.Ok{value:.False}=>70u8,.Ok{value:.Unknown}=>85u8,
        .Err(.LengthOperand)=>76u8,.Err(.ContainmentOperand)=>67u8,.Err(.NonScalar)=>83u8,.Err(.Incomparable)=>73u8,
        _=>0u8,
    }
}
priv fn collection_doc_match(result:Result<bool,wood.query.eval.Error>)->u8 {
    match result{
        .Ok{value}=>if value{84u8}else{70u8},
        .Err(.LengthOperand)=>76u8,.Err(.ContainmentOperand)=>67u8,.Err(.NonScalar)=>83u8,.Err(.Incomparable)=>73u8,
        _=>0u8,
    }
}
test "actual pinned Wode document size and all shared evaluator matrix" {
    let rows=wood.json.parse(${raw(JSON.stringify(rows))})?
    let cases=[
${matrix.map(c=>`        (${raw(c.input)},${JSON.stringify(c.truth)},${JSON.stringify(c.matches)})`).join(',\n')}
    ]
    assert rows.len()==${rows.length}u64&&cases.len()==${matrix.length}u64
    for c in cases{
        let program=compile(wood.json.parse(c.0)?)?
        for i in 0u64..rows.len(){
            let .Some(row)=rows.at_view(i) else{assert false;return}
            let truth:Result<wood.query.expr.Truth,wood.query.eval.Error> =try program.evaluate(row.to_owned())
            let matched:Result<bool,wood.query.eval.Error> =try program.matches(row.to_owned())
            assert collection_doc_outcome(truth)==c.1.byte(i)
            assert collection_doc_match(matched)==c.2.byte(i)
        }
    }
}
@derive(Copy,Eq)
priv enum CollectionDocError{Size,AllList,AllScalar,AllQuote,Field,RootSize,RootAll}
test "actual pinned Wode invalid size and all reject before evaluation" {
    for c in [
${rejected.map(c=>`        (${raw(c.input)},CollectionDocError.${c.error})`).join(',\n')}
    ]{
        let result:Result<wood.query.expr.Expr,Error> =try lower(wood.json.parse(c.0)?)
        match c.1{
            .Size=>assert result is .Err{error:.InvalidValue{operator:r#"$size"#}},
            .AllList=>assert result is .Err{error:.ExpectedList{operator:r#"$all"#}},
            .AllScalar=>assert result is .Err(.ExpectedScalar{..}),
            .AllQuote=>assert result is .Err{error:.InvalidValue{operator:"literal"}},
            .Field=>assert result is .Err(.InvalidField{..}),
            .RootSize=>assert result is .Err{error:.UnsupportedOperator{operator:r#"$size"#,..}},
            .RootAll=>assert result is .Err{error:.UnsupportedOperator{operator:r#"$all"#,..}},
        }
    }
}
`;
const folder=dirname(fileURLToPath(import.meta.url));
for(const [target,text] of [[resolve(folder,'document-collections.json'),json],[resolve(folder,'../../pkg/query/doc/collection_reference_tests.blood'),blood]]){
 if(mode==='--write')writeFileSync(target,text);else assert.equal(readFileSync(target,'utf8'),text);
}
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
console.log(JSON.stringify({queries:matrix.length,rows:rows.length,truthAndPredicateChecks:matrix.length*rows.length*2,rejected:rejected.length,jsonSha256:sha(json),bloodSha256:sha(blood)}));
