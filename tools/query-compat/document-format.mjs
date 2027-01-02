// Actual pinned Wode formatDocumentQuery, direct conditions and parser.
// No user callbacks, regex engine or submitted JavaScript are executed.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const [checkout,mode='--check',collectionsPath,conditionsPath]=process.argv.slice(2);assert(checkout&&['--check','--write'].includes(mode));
const revision='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const root=resolve(checkout,'packages/wener-miniquery');
const blobs={
 'src/doc/formatDocumentQuery.ts':'318dbcc9d89be6c417f61eba006c62b32bf07c23',
 'src/doc/lowerDocumentQuery.ts':'9c0a5c2ddd19b97793f840a8b6fd3ff56460a81e',
 'src/doc/documentQueryToExpr.ts':'840d11477e271963784a04a4da80c45716a17998',
 'src/ast/formatQuery.ts':'74d4762dc0098c40872c61ebe8a41e29609159bf',
 'src/ast/queryText.ts':'bdaa29077d1228f73d6fb9b09f00ad396213ffa3',
 'src/ast/parser.js':'091805a9dbab608335c9ed7321c73871e5195cd3',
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
const {formatDocumentQuery}=await import(pathToFileURL(resolve(root,'src/doc/formatDocumentQuery.ts')).href);
const {documentQueryConditions}=await import(pathToFileURL(resolve(root,'src/doc/documentQueryToExpr.ts')).href);
const {parse}=await import(pathToFileURL(resolve(root,'src/ast/parser.js')).href);
const folder=dirname(fileURLToPath(import.meta.url));
const collectionsRaw=readFileSync(collectionsPath??resolve(folder,'document-collections.json'),'utf8');
const conditionsRaw=readFileSync(conditionsPath??resolve(folder,'document-conditions.json'),'utf8');
const collection=JSON.parse(collectionsRaw),conditions=JSON.parse(conditionsRaw);
assert.equal(collection.revision,revision);assert.equal(conditions.revision,revision);
assert.equal(collection.queries.length,31);assert.equal(conditions.queries.length,32);
const q=(id,value)=>({id,input:JSON.stringify(value)});
const extra=[
 q('manual-example-order',[{z:1},{tags:{$all:['a',null],$size:2}}]),
 q('nested-and-flattens',{$and:[{a:1},{$and:[{b:2},{c:3}]}]}),
 q('nested-or-flattens',{$or:[{a:1},{$or:[{b:2},{c:3}]}]}),
 q('left-implicit-and-flattens',{$and:[{a:{$gt:1,$lt:5},b:2},{c:3}]}),
 q('right-implicit-and-flattens',{$and:[{c:3},{a:{$gt:1,$lt:5},b:2}]}),
 q('membership-null-or-flattens',{$or:[{a:{$in:[1,null]}},{b:2}]}),
 q('membership-null-and-flattens',{$and:[{a:{$nin:[1,null]}},{b:2}]}),
 q('not-and-inner-flattens',{$not:{$and:[{a:{$gte:1,$lt:5}},{$and:[{b:2},{c:3}]}]}}),
 q('nor-or-inner-flattens',{$nor:[{a:1},{$or:[{b:2},{c:3}]}]}),
 q('mixed-group-preserved',{$and:[{a:1},{$or:[{b:2},{c:3}]}]}),
 q('array-groups-order',[{$or:[{a:1},{b:2}]},{c:3,z:1}]),
];
const unique=rows=>[...new Map(rows.map(row=>[row.input,{id:row.id,input:row.input}])).values()];
const queries=unique([...collection.queries,...conditions.queries,...extra]);
function checked(query){
 const value=JSON.parse(query.input),expected=formatDocumentQuery(value),ast=documentQueryConditions(value);
 assert.equal(expected.length,ast.length,query.id);
 for(let i=0;i<expected.length;i++)assert.deepEqual(parse(expected[i]),ast[i],query.id+':'+i);
 return {...query,expected};
}
const rows=queries.map(checked);
const rejected=unique([...collection.rejected,...conditions.rejected]).map(query=>{
 assert.throws(()=>formatDocumentQuery(JSON.parse(query.input)),undefined,query.id);return query;
});
// Native readback is intentionally bounded, unlike Wode. An alternating
// nested query stays within document/projection depth, but its native syntax
// may reach a generated recognition-frame limit. Never return partial text.
let deep={a:1};for(let i=0;i<12;i++)deep={[i%2?'$and':'$or']:[{a:i+2},deep]};
const limit=checked(q('bounded-readback-whole-operation',[{z:1},deep]));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const data=JSON.stringify({revision,blobs,sourceFixtures:{collectionsSha256:sha(collectionsRaw),conditionsSha256:sha(conditionsRaw)},rows,rejected,limit},null,2)+'\n';
const raw=s=>'r#"'+s+'"#';
const lit=x=>JSON.stringify(x);
const groups=[];for(let i=0;i<rows.length;i+=20)groups.push(rows.slice(i,i+20));
let blood='// Generated from actual pinned Wode formatDocumentQuery; do not hand edit.\nnamespace wood.query.doc.miniquery\n\n';
blood+='priv struct DocumentFormatCase{input:str,expected:Vec<str>}\n';
blood+='priv fn document_format_groups()->u64{'+groups.length+'u64}\n';
blood+='priv fn document_format_cases(group:u64)->Vec<DocumentFormatCase>{match group{\n';
groups.forEach((g,i)=>blood+='    '+i+'u64=>document_format_group_'+i+'(),\n');blood+='    _=>[],\n}}\n';
groups.forEach((g,i)=>blood+='priv fn document_format_group_'+i+'()->Vec<DocumentFormatCase>{[\n'+g.map(c=>'    DocumentFormatCase{input:'+raw(c.input)+',expected:['+c.expected.map(lit).join(',')+']},').join('\n')+'\n]}\n');
blood+='test "actual pinned Wode ordered document MiniQuery condition strings" {\n    let count=0u64\n    for group in 0u64..document_format_groups(){\n        for c in document_format_cases(group){\n            let actual=format_conditions(wood.json.parse(c.input)?)?\n            assert actual==c.expected\n            count=count+actual.len()\n        }\n    }\n    assert count=='+rows.reduce((n,r)=>n+r.expected.length,0)+'u64\n}\n';
blood+='test "invalid document formatting fails before returning any text" {\n    for input in [\n'+rejected.map(c=>'        '+raw(c.input)).join(',\n')+'\n    ]{\n        let result:Result<Vec<str>,Error> =try format_conditions(wood.json.parse(input)?)\n        assert result is .Err(.Query{..})\n    }\n}\n';
blood+='test "document formatting readback resource refusal does not return partial text" {\n    let input=wood.json.parse('+raw(limit.input)+')?\n    let expected=['+limit.expected.map(lit).join(',')+']\n    assert expected.len()==2u64\n    assert wood.lang.miniquery.parse_ast(expected[0])? is .Compare{..}\n    let reread:Result<wood.lang.miniquery.ast.Expr,wood.lang.miniquery.AstParseError> =try wood.lang.miniquery.parse_ast(expected[1])\n    assert reread is .Err(.DepthLimit)||reread is .Err(.StepLimit)||reread is .Err(.InputLimit)\n    let result:Result<Vec<str>,Error> =try format_conditions(input)\n    assert result is .Err{error:.Syntax{error:.Native{error:.VerificationLimit}}}\n}\n';
for(const [path,text] of [[resolve(folder,'document-format.json'),data],[resolve(folder,'../../pkg/query/doc/miniquery/reference_tests.blood'),blood]]){
 if(mode==='--write')writeFileSync(path,text);else assert.equal(readFileSync(path,'utf8'),text);
}
console.log(JSON.stringify({queries:rows.length,conditionStrings:rows.reduce((n,r)=>n+r.expected.length,0),rejected:rejected.length,limitCases:1,jsonSha256:sha(data),bloodSha256:sha(blood)}));
