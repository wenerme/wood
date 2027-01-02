// Exact pinned Wode document condition extraction + evaluator. No parser,
// onSearch callback, regex engine or arbitrary submitted code is used.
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
 'src/ast/formatQuery.ts':'74d4762dc0098c40872c61ebe8a41e29609159bf',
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
const {documentQueryConditions}=await import(pathToFileURL(resolve(root,'src/doc/documentQueryToExpr.ts')).href);
const {lowerDocumentQueryConditions}=await import(pathToFileURL(resolve(root,'src/doc/lowerDocumentQuery.ts')).href);
const {compileExpression,compilePredicate}=await import(pathToFileURL(resolve(root,'src/eval/compileExpression.ts')).href);
const q=(id,query)=>({id,input:JSON.stringify(query)});
const queries=[
 q('null',null),q('empty',{}),q('metadata-only',{$comment:'x',$$note:true}),q('disabled-root',{$$disable:true,a:1}),
 q('sorted-fields',{z:1,b:2,a:3}),q('nested-fields',{profile:{age:{$gte:18,$lt:65},status:'active'},a:1}),
 q('mixed-field-operator-nesting',{a:{$gt:1,b:2,c:3}}),q('multiple-field-operators',{a:{$eq:1,$ne:2,$exists:true}}),
 q('dotted-fields',{'profile.age':{$gte:18,$lt:65},'profile.status':'active'}),q('field-membership-null-inclusive',{a:{$in:[1,null],$nin:[2,null]}}),
 q('implicit-empty-and-disabled',{a:{},b:{$$disable:true},c:1}),q('top-and-group',{$and:[{a:1},{b:2}],c:3}),
 q('top-or-group',{$or:[{a:1},{b:2}],c:3}),q('nested-same-op',{$and:[{a:1,$and:[{b:2},{c:3}]},{z:4}],b:1}),
 q('field-relative-group',{a:{$or:[{$gt:1},{$lt:0}],$ne:2},b:1}),q('named-relative-group',{a:{$and:{greater:{$gt:1},less:{$lt:5},off:{$$disable:true}}}}),
 q('nested-branch-objects',{$or:[{profile:{age:{$gte:18,$lt:65},status:'active'}},{b:2}],c:3}),
 q('root-list-order',[{z:1,a:2},null,{b:3},{$$disable:true,a:99},{a:1}]),q('root-list-empty',[]),
 q('root-list-groups',[{$or:[{a:1},{b:1}]},{c:1}]),q('root-list-null-and-empty',[null,{},{$$disable:true}]),
 q('empty-or-true',{$or:[{}, {a:1}],b:2}),q('empty-nor-false',{$nor:[{}, {a:1}],b:2}),
 q('all-disabled-or',{$or:[{$$disable:true}],a:1}),q('not-empty',{$not:{},a:1}),q('not-disabled',{$not:{$$disable:true},a:1}),
 q('size-all',{a:{$size:2,$all:[1,null],$exists:true}}),q('size-group',{a:{$or:[{$size:1},{$all:[2]}],$size:2}}),
 q('like-group',{a:{$like:'x%',$nlike:'xa'}}),q('disabled-text-root',{$text:{$$disable:true,$search:'x'},a:1}),
 q('disabled-text-malformed',{$text:{$$disable:true,bad:true},a:1}),
 q('disabled-text-branch',{$or:[{$text:{$$disable:true}},{a:1}],b:2}),
];
const rows=[{}, {a:null}, {a:0,b:1,c:3,z:1}, {a:1,b:2,c:3,z:1}, {a:2,b:3,c:1,z:1}, {a:3,b:2,c:3,z:4},
 {a:-1,b:1,c:1},{a:'x'},{a:'xa'},{a:'x😀'},{a:false},{a:true},{a:{b:2,c:3}},
 {a:[1,null]},{a:[2]},{a:[1,2]},{a:[]},{a:[[1]]},{a:{x:1}},
 {profile:{age:17,status:'active'}},{profile:{age:23,status:'active'}},{profile:{age:65,status:'active'}},
 {profile:{age:23,status:'inactive'}},{profile:[{age:23,status:'active'}]}, {b:2,c:3}];
const invalid=[
 q('root-number',1),q('root-string','x'),q('root-list-member-number',[{},1]),q('root-list-member-array',[[]]),
 q('where',{$where:'x'}),q('invalid-under-empty-or',{$or:[{},{a:{$size:-1}}]}),q('bad-field',{_id:1}),
 q('active-text-root',{$text:{$search:'hello'}}),q('active-text-field',{a:{$text:{$search:'hello'}}}),q('disabled-text-field',{a:{$text:{$$disable:true,$search:'x'},$exists:true}}),
 q('bad-group',{$or:1}),q('all-not-list',{a:{$all:1}}),q('list-invalid-after-valid',[{a:1},{b:{$all:1}}]),
];
function output(run,row){
 try{const v=run(row);assert(v===null||typeof v==='boolean');return v===null?'U':v?'T':'F'}catch(e){
  assert(e instanceof TypeError);const m=e.message;
  const type=m.includes('LENGTH requires a string or array')?'L':m.includes('containment requires two arrays of scalars')?'C':m.includes('requires a scalar value')?'S':m.includes('ordering requires')?'I':m.includes('LIKE requires a string operand')?'P':null;
  assert(type,m);return type;
 }
}
function matrix(exprs){return exprs.map(expr=>{
 const value=compileExpression(expr),predicate=compilePredicate(expr);
 const truth=rows.map(row=>output(value,row)).join(''),matches=rows.map(row=>output(predicate,row)).join('');
 assert.equal(matches,truth.replaceAll('U','F'));return {truth,matches};
})}
const expected=queries.map(entry=>{
 const query=JSON.parse(entry.input);
 const publicResult=matrix(documentQueryConditions(query)),evalResult=matrix(lowerDocumentQueryConditions(query));
 assert.deepEqual(publicResult,evalResult,entry.id);
 return {...entry,conditions:publicResult};
});
const rejected=invalid.map(entry=>{
 try{documentQueryConditions(JSON.parse(entry.input));assert.fail('expected rejection '+entry.id)}catch(e){
  const m=e.message;
  const error=m.includes('expected an object')?'ExpectedObject':m.includes('Unsupported operator $where')?'Where':m.includes('$size requires a non-negative integer')?'Size':m.includes('Field can not be written')?'Field':m.includes('$text requires the onSearch option')||m.includes('Unsupported operator $text')?'Text':m.includes('$or requires a list or a record of queries')?'Group':m.includes('$all requires an array')?'All':null;
  assert(error,m);return {...entry,error};
 }
});
const data=JSON.stringify({revision,blobs,rows,queries:expected,rejected},null,2)+'\n';
const raw=s=>'r#"'+s+'"#';
const blood=`// Generated from actual pinned Wode public/evaluation condition extraction; do not edit.
namespace wood.query.doc

priv fn doc_condition_truth(result:Result<wood.query.expr.Scalar,wood.query.eval.Error>)->u8{
    match result{
        .Ok{value:.Bool{value:true}}=>84u8,.Ok{value:.Bool{value:false}}=>70u8,.Ok{value:.Null}=>85u8,
        .Err(.LengthOperand)=>76u8,.Err(.ContainmentOperand)=>67u8,.Err(.NonScalar)=>83u8,
        .Err(.Incomparable)=>73u8,.Err(.LikeOperand)=>80u8,_=>0u8,
    }
}
priv fn doc_condition_match(result:Result<bool,wood.query.eval.Error>)->u8{
    match result{
        .Ok{value}=>if value{84u8}else{70u8},.Err(.LengthOperand)=>76u8,.Err(.ContainmentOperand)=>67u8,
        .Err(.NonScalar)=>83u8,.Err(.Incomparable)=>73u8,.Err(.LikeOperand)=>80u8,_=>0u8,
    }
}
priv struct DocumentConditionCase{input:str,truth:Vec<str>,matches:Vec<str>}
test "actual pinned Wode ordered condition extraction including legacy list input" {
    let rows=wood.json.parse(${raw(JSON.stringify(rows))})?
    let cases=[
${expected.map(c=>`        DocumentConditionCase{input:${raw(c.input)},truth:[${c.conditions.map(x=>JSON.stringify(x.truth)).join(',')}],matches:[${c.conditions.map(x=>JSON.stringify(x.matches)).join(',')}]}`).join(',\n')}
    ]
    assert rows.len()==${rows.length}u64&&cases.len()==${expected.length}u64
    for c in cases{
        let extracted=conditions(wood.json.parse(c.input)?)?
        assert extracted.len()==c.truth.len()&&extracted.len()==c.matches.len()
        for i in 0u64..extracted.len(){
            // Explicit value-mode predicate wrapping preserves Wode raw
            // operand error domains. Legacy eval.compile remains unchanged.
            let operand:wood.query.expr.Operand=.Predicate{expression:Box.new(extracted[i].clone())}
            let program=wood.query.eval.compile_value(operand)?
            for j in 0u64..rows.len(){
                let .Some(row)=rows.at_view(j) else{assert false;return}
                let result:Result<wood.query.expr.Scalar,wood.query.eval.Error> =try program.evaluate(row.to_owned())
                let matched:Result<bool,wood.query.eval.Error> =try program.matches(row.to_owned())
                assert doc_condition_truth(result)==c.truth[i].byte(j)
                assert doc_condition_match(matched)==c.matches[i].byte(j)
            }
        }
    }
}
@derive(Copy,Eq)
priv enum DocumentConditionError{ExpectedObject,Where,Size,Field,Text,Group,All}
test "ordered condition extraction rejects malformed or unsupported active branches" {
    for c in [
${rejected.map(c=>`        (${raw(c.input)},DocumentConditionError.${c.error})`).join(',\n')}
    ]{
        let result:Result<Vec<wood.query.expr.Expr>,Error> =try conditions(wood.json.parse(c.0)?)
        match c.1{
            .ExpectedObject=>assert result is .Err(.ExpectedObject{..}),
            .Where=>assert result is .Err{error:.UnsupportedOperator{operator:r#"$where"#,..}},
            .Size=>assert result is .Err{error:.InvalidValue{operator:r#"$size"#}},
            .Field=>assert result is .Err(.InvalidField{..}),
            .Text=>assert result is .Err{error:.UnsupportedOperator{operator:r#"$text"#,..}},
            .Group=>assert result is .Err{error:.ExpectedGroup{operator:r#"$or"#}},
            .All=>assert result is .Err{error:.ExpectedList{operator:r#"$all"#}},
        }
    }
}
`;
const folder=dirname(fileURLToPath(import.meta.url));
for(const [file,text] of [[resolve(folder,'document-conditions.json'),data],[resolve(folder,'../../pkg/query/doc/conditions_reference_tests.blood'),blood]]){
 if(mode==='--write')writeFileSync(file,text);else assert.equal(readFileSync(file,'utf8'),text);
}
const total=expected.reduce((n,c)=>n+c.conditions.length,0),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
console.log(JSON.stringify({queries:expected.length,conditions:total,rows:rows.length,truthAndPredicateChecks:total*rows.length*2,rejected:rejected.length,jsonSha256:sha(data),bloodSha256:sha(blood)}));
