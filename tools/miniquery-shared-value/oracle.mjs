// Trusted pinned Wode evaluator + parser. No arbitrary host code/row accessors.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {registerHooks} from 'node:module';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const [checkout,mode='--check']=process.argv.slice(2);
assert(checkout&&['--check','--write'].includes(mode));
const rev='52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d';
const root=resolve(checkout,'packages/wener-miniquery');
const blobs={
 'src/ast/parser.js':'091805a9dbab608335c9ed7321c73871e5195cd3',
 'src/eval/compileExpression.ts':'0e631176de8897a5130fc542a5eccfbaa826218a',
 'src/eval/values.ts':'bd859e4ea46c750c1179b1f1c30c22a2d8d925bb',
 'src/eval/like.ts':'b62ad2e6b72e2cbe2670000f9f31a749b625c218',
};
const git=(...args)=>execFileSync('git',['-C',checkout,...args],{encoding:'utf8'}).trim();
assert.equal(git('rev-parse','HEAD'),rev);
for(const [file,blob] of Object.entries(blobs)){
 assert.equal(git('rev-parse',rev+':packages/wener-miniquery/'+file),blob);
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
const {parse}=await import(pathToFileURL(resolve(root,'src/ast/parser.js')).href);
const {compileExpression,compilePredicate}=await import(pathToFileURL(resolve(root,'src/eval/compileExpression.ts')).href);
// Number output is exact binary64 bits, not a JSON number (which loses -0).
const view=new DataView(new ArrayBuffer(8));
function output(value){
 if(value===null)return {kind:'null'};
 if(typeof value==='number'){assert(Number.isFinite(value));view.setFloat64(0,value);return {kind:'number',bits:view.getBigUint64(0).toString(16).padStart(16,'0')}}
 if(typeof value==='boolean')return {kind:'bool',value};
 if(typeof value==='string')return {kind:'text',value};
 return {kind:'document',value}; // explicitly outside initial scalar result scope
}
function failure(error,stage){
 assert(error instanceof TypeError);
 const message=error.message;
 const errorKind=message.includes('arithmetic requires finite numbers')?'arithmetic':
  message.includes('logical operands must be boolean or NULL')?'nonboolean':
  message.includes('requires a scalar value')?'nonscalar':
  message.includes('ordering requires')?'incomparable':
  message.includes('LIKE requires a string operand')?'like-operand':
  message.includes('LENGTH requires exactly one argument')?'length-arity':
  message.includes('LENGTH requires a string or array')?'length-operand':
  message.includes('containment requires two arrays of scalars')?'containment-operand':
  message.includes('Unsupported MiniQuery function')?'unsupported-function':null;
 assert(errorKind,'unclassified '+message);
 return {kind:'error',stage,errorKind};
}
function evaluate(compile,expr,row){
 let read;try{read=compile(expr)}catch(error){return failure(error,'compile')}
 try{return output(read(row))}catch(error){return failure(error,'evaluate')}
}
const huge='9'.repeat(309);
const almostMax='17976931348623157'+'0'.repeat(292);
const cases=[
 ['precedence','2 + 3 * 4 - 6 / 3 + 5 % 3'],
 ['left-fold','10-3-2'], ['negative-remainder','-5 % 3'], ['positive-remainder','5 % -3'],
 ['negative-zero-input','-0'], ['negative-zero-multiply','-0*2'], ['negative-zero-remainder','-4%2'],
 ['negative-zero-divide','0/-2'], ['ordinary-fraction','1/3'], ['signed-zero-compare','-0 = 0'],
 ['missing-null','missing + 2'], ['explicit-null','a + 2',{a:null}], ['field-number','a * 2',{a:3}],
 ['left-null-type-skip','NULL + "x"'], ['right-null-type-skip','"x" + NULL'],
 ['null-object-skip','a + NULL',{a:{nested:1}}], ['null-array-skip','NULL * a',{a:[1]}],
 ['null-left-not-lazy','NULL + (1/0)'], ['null-right-not-lazy','(1/0) + NULL'],
 ['null-equality-not-lazy','NULL = (1/0)'], ['null-order-not-lazy','(1/0) < NULL'],
 ['division-zero','1/0'], ['zero-zero','0/0'], ['modulo-zero','1%0'], ['nonfinite-result',almostMax+' * 2'],
 ['numeric-coercion-refused','a + 1',{a:'4'}], ['bool-coercion-refused','TRUE + 1'],
 ['object-coercion-refused','a + 1',{a:{nested:1}}], ['array-coercion-refused','a + 1',{a:[1]}],
 ['simple-null','CASE NULL WHEN NULL THEN 1 ELSE 2 END'],
 ['simple-missing','CASE missing WHEN NULL THEN 1 ELSE 2 END'],
 ['simple-strict','CASE a WHEN "1" THEN "string" WHEN 1 THEN "number" ELSE "other" END',{a:1}],
 ['simple-first-match','CASE a WHEN 1 THEN 2 WHEN 1 THEN 3 ELSE 4 END',{a:1}],
 ['simple-computed','CASE a+1 WHEN 2 THEN 3 ELSE 4 END',{a:1}],
 ['simple-subject-error','CASE 1/0 WHEN NULL THEN 1 ELSE 2 END'],
 ['searched-null-skips','CASE WHEN NULL THEN 1 WHEN TRUE THEN 2 END'],
 ['searched-nonboolean','CASE WHEN 1 THEN 2 ELSE 3 END'],
 ['searched-no-else','CASE WHEN FALSE THEN 1 END'],
 ['searched-explicit-null','CASE WHEN FALSE THEN 1 ELSE NULL END'],
 ['searched-selected','CASE WHEN a>1 THEN a*2 ELSE 3 END',{a:4}],
 ['searched-lazy-then','CASE WHEN FALSE THEN 1/0 ELSE 2 END'],
 ['searched-lazy-when','CASE WHEN TRUE THEN 1 WHEN 1/0 THEN 2 END'],
 ['searched-lazy-else','CASE WHEN TRUE THEN 1 ELSE 1/0 END'],
 ['searched-selected-error','CASE WHEN TRUE THEN 1/0 ELSE 2 END'],
 ['simple-lazy-then','CASE 1 WHEN 2 THEN 1/0 ELSE 3 END'],
 ['simple-lazy-when','CASE 1 WHEN 1 THEN 2 WHEN 1/0 THEN 3 END'],
 ['simple-null-type-skip','CASE NULL WHEN a THEN 1 ELSE 2 END',{a:{nested:1}}],
 ['case-nested','CASE WHEN TRUE THEN CASE 1 WHEN 1 THEN -0 ELSE 2 END END'],
 ['case-boolean-predicate','CASE WHEN TRUE THEN a>0 ELSE FALSE END',{a:2}],
 ['case-string-predicate','CASE WHEN TRUE THEN "yes" ELSE FALSE END'],
 ['case-null-predicate','CASE WHEN FALSE THEN TRUE END'],
 ['computed-order-object','(CASE WHEN TRUE THEN a END) < 5',{a:{x:1}}],
 ['computed-order-mixed','(CASE WHEN TRUE THEN a END) < 5',{a:'4'}],
 ['computed-order-numeric','(CASE WHEN TRUE THEN a+1 END) < 5',{a:3}],
 ['computed-order-null-skip','(CASE WHEN FALSE THEN 1 END) < a',{a:[1]}],
 ['computed-is-null','(CASE WHEN FALSE THEN 1 END) IS NULL'],
 ['computed-is-true','(CASE WHEN TRUE THEN 1 END) IS TRUE'],
 ['computed-compare','a*2 = CASE WHEN b THEN 4 ELSE 2 END',{a:2,b:true}],
 ['lazy-logic-right','TRUE OR (1/0=1)'], ['logic-needs-right','NULL OR (1/0=1)'],
 ['nonfinite-compile-in-lazy-branch','CASE WHEN FALSE THEN '+huge+' ELSE 1 END'],
 ['unsupported-compile-in-lazy-branch','CASE WHEN FALSE THEN nope(1) ELSE 1 END'],
 ['raw-document-result','CASE WHEN TRUE THEN a ELSE NULL END',{a:{x:1}}],
 ['raw-array-result','CASE WHEN TRUE THEN a ELSE NULL END',{a:[1,2]}],
 ['raw-case-is-null','(CASE WHEN TRUE THEN a ELSE NULL END) IS NULL',{a:{x:1}}],
 ['raw-case-is-true','(CASE WHEN TRUE THEN a ELSE NULL END) IS TRUE',{a:[1,2]}],
 ['raw-case-simple-error','CASE a WHEN 1 THEN 2 ELSE 3 END',{a:[1]}],
 // Computed membership, BETWEEN and LIKE use actual pinned Wode execution.
 ['static-in-hit','(a+1) IN (2,3)',{a:2}],
 ['static-in-null-miss','(a+1) IN (1,NULL)',{a:2}],
 ['static-not-in-null-miss','(a+1) NOT IN (1,NULL)',{a:2}],
 ['static-in-empty-lazy','(1/0) IN ()'],
 ['static-not-in-empty-lazy','(1/0) NOT IN ()'],
 ['static-in-runtime-error','(1/0) IN (1)'],
 ['static-in-null-subject','(missing+1) IN (1,2)'],
 ['dynamic-in-ref-hit','(a+1) IN (b,2)',{a:2,b:3}],
 ['dynamic-in-ref-null-miss','(a+1) IN (b,2)',{a:2}],
 ['dynamic-not-in-ref-miss','(a+1) NOT IN (b,2)',{a:2,b:1}],
 ['dynamic-in-lazy-member','(a+1) IN (2,b)',{a:1,b:[1]}],
 ['dynamic-in-invalid-member','(a+1) IN (b,2)',{a:1,b:[1]}],
 ['dynamic-in-null-skips-member','(missing+1) IN (b,2)',{b:[1]}],
 ['dynamic-in-strict-mixed','(CASE WHEN TRUE THEN a END) IN (b,2)',{a:'2',b:2}],
 ['dynamic-in-null-then-hit','(a+1) IN (b,2)',{a:1}],
 ['between-computed-hit','(a+1) BETWEEN 2 AND 4',{a:2}],
 ['between-low-lazy-high','(a+1) BETWEEN low AND high',{a:0,low:2,high:[1]}],
 ['not-between-low-lazy-high','(a+1) NOT BETWEEN low AND high',{a:0,low:2,high:[1]}],
 ['between-high-needed-invalid','(a+1) BETWEEN low AND high',{a:2,low:2,high:[1]}],
 ['between-low-null-high-excludes','(a+1) BETWEEN NULL AND 2',{a:2}],
 ['between-low-null-high-inside','(a+1) BETWEEN NULL AND 4',{a:2}],
 ['between-not-low-null-high-excludes','(a+1) NOT BETWEEN NULL AND 2',{a:2}],
 ['between-subject-null','(missing+1) BETWEEN low AND high',{low:[1],high:{x:1}}],
 ['between-mixed-types','(a+1) BETWEEN low AND high',{a:2,low:'2',high:4}],
 ['between-computed-string','(CASE WHEN TRUE THEN a END) BETWEEN low AND high',{a:'😀',low:'a',high:'\ue000'}],
 ['like-computed-text','(CASE WHEN TRUE THEN a END) LIKE "a_"',{a:'a😀'}],
 ['like-computed-not-text','(CASE WHEN TRUE THEN a END) NOT LIKE "a_"',{a:'a😀'}],
 ['like-computed-null','(CASE WHEN FALSE THEN a END) LIKE "%"',{a:'x'}],
 ['like-computed-number','(a+1) LIKE "%"',{a:1}],
 ['like-computed-object','(CASE WHEN TRUE THEN a END) LIKE "%"',{a:{x:1}}],
 ['like-computed-array','(CASE WHEN TRUE THEN a END) LIKE "%"',{a:[1]}],
 ['like-computed-empty','(CASE WHEN TRUE THEN a END) LIKE ""',{a:''}],
 ['like-computed-backslash','(CASE WHEN TRUE THEN a END) LIKE "a\\_"',{a:'a\\z'}],
 ['case-membership-condition','CASE WHEN a+1 IN (b,2) THEN 1 ELSE 0 END',{a:1,b:3}],
 ['like-lazy-logic','TRUE OR ((1/0) LIKE "%")'],
 ['between-low-null-high-invalid','(a+1) BETWEEN NULL AND high',{a:2,high:[1]}],
 ['static-in-empty-validates-literal','(CASE WHEN FALSE THEN '+huge+' ELSE 1 END) IN ()'],
 // The sole upstream built-in function is case-insensitive LENGTH.
 ['length-ascii','LENGTH("Hello")'],
 ['length-case-mixed','LeNgTh("Hello")'],
 ['length-empty-string','LENGTH("")'],
 ['length-code-point','LENGTH("🌱x")'],
 ['length-combining-code-points','LENGTH("é")'],
 ['length-zwj-code-points','LENGTH("👨‍👩‍👧‍👦")'],
 ['length-regional-indicators','LENGTH("🇨🇳")'],
 ['length-newline','LENGTH("a\n")'],
 ['length-raw-string','LENGTH(a)',{a:'😀x'}],
 ['length-empty-array','LENGTH(a)',{a:[]}],
 ['length-nested-array','LENGTH(a)',{a:[1,null,[2],{x:1}]}],
 ['length-dotted-ref','LENGTH(a.b)',{a:{b:['x','y']}}],
 ['length-null','LENGTH(NULL)'],
 ['length-missing','LENGTH(missing)'],
 ['length-row-null','LENGTH(a)',{a:null}],
 ['length-negative-boolean-coercion','LENGTH(TRUE)'],
 ['length-negative-number-coercion','LENGTH(1)'],
 ['length-negative-object-coercion','LENGTH(a)',{a:{length:42}}],
 ['length-number-result-predicate','LENGTH("x") = 1'],
 ['length-arithmetic','LENGTH("🌱x")+1'],
 ['length-membership','LENGTH(a) IN (0,2)',{a:['x','y']}],
 ['length-case-condition','CASE WHEN LENGTH(a)>0 THEN 1 ELSE 0 END',{a:['x']}],
 ['length-lazy-case','CASE WHEN FALSE THEN LENGTH(1) ELSE 2 END'],
 ['length-lazy-logic','TRUE OR LENGTH(1)=1'],
 ['length-arity-empty','LENGTH()'],
 ['length-arity-two','LENGTH(1,2)'],
 ['length-arity-unreachable','CASE WHEN FALSE THEN LENGTH() ELSE 2 END'],
 ['length-invalid-argument-before-arity','LENGTH('+huge+', 1)'],
 ['length-unregistered-function','not_length("x")'],
 // Native collection values retain raw members until an operation requires
 // scalar conversion. Wode's @>/<@ validate every element of flat arrays.
 ['collection-literal-final','[1,2,NULL]'],
 ['collection-dynamic-final','[a,1]',{a:{x:1}}],
 ['collection-empty-final','[]'],
 ['collection-is-null','[1,2] IS NULL'],
 ['collection-is-not-null','[] IS NOT NULL'],
 ['collection-is-true','[TRUE] IS TRUE'],
 ['collection-is-not-false','[] IS NOT FALSE'],
 ['collection-null-equality','[] = NULL'],
 ['collection-equality-nonscalar','[1,2] = [1,2]'],
 ['collection-order-nonscalar','[] < []'],
 ['collection-null-arithmetic','[1,2]+NULL'],
 ['collection-arithmetic-error','[1,2]+1'],
 ['collection-case-final','CASE WHEN TRUE THEN [1,2] ELSE NULL END'],
 ['collection-case-is-null','(CASE WHEN TRUE THEN [1] END) IS NULL'],
 ['contains-literal','[1,2,3] @> [2,1]'],
 ['contained-by-literal','[1,2] <@ [2,1,3]'],
 ['contains-miss','[1,2] @> [3]'],
 ['contains-duplicates-set','[1] @> [1,1,1]'],
 ['contains-strict-types','[1] @> ["1"]'],
 ['contains-null-member','[1,NULL] @> [NULL]'],
 ['contains-signed-zero','[-0] @> [0]'],
 ['contains-not-bool-number','[0] @> [FALSE]'],
 ['contains-empty-both','[] @> []'],
 ['contains-empty-required','[1,NULL] @> []'],
 ['contains-empty-available','[] @> [NULL]'],
 ['contains-null-subject','NULL @> [1]'],
 ['contains-null-right','[1] @> NULL'],
 ['contains-missing','missing @> [1]'],
 ['contains-null-not-lazy','NULL @> (1/0)'],
 ['contained-by-null-not-lazy','(1/0) <@ NULL'],
 ['contains-null-skips-invalid-member','NULL @> [a]',{a:{x:1}}],
 ['contains-row-array','tags @> [2,1]',{tags:[1,2,3]}],
 ['contained-by-row-array','[a,2] <@ tags',{tags:[1,2,3],a:1}],
 ['contains-both-row-arrays','a @> b',{a:[1,2],b:[2]}],
 ['contains-invalid-scalar','1 @> []'],
 ['contains-invalid-object','a @> [1]',{a:{x:1}}],
 ['contains-invalid-string','[1] <@ "1"'],
 ['contains-invalid-element-empty-required','a @> []',{a:[[]]}],
 ['contains-invalid-element-after-miss','[1] @> [2,a]',{a:{x:1}}],
 ['contains-invalid-available-after-match','[1,a] @> [1]',{a:[2]}],
 ['contains-type-check-before-element-check','a @> b',{a:[[]],b:{x:1}}],
 ['contains-case-array','(CASE WHEN TRUE THEN a END) @> [2]',{a:[1,2,3]}],
 ['contains-case-list','(CASE WHEN TRUE THEN [1,2] END) @> [2]'],
 ['contains-indexed-types','a @> [NULL,0,TRUE,FALSE,"1"]',{a:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,null,true,false,'1']}],
 ['contains-indexed-signed-zero','[-0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15] @> [0,15]'],
 ['contains-indexed-strict-types','a @> [0,"1"]',{a:Array.from({length:20},(_,i)=>i)}],
 ['contains-indexed-invalid-after-miss','a @> [99,b]',{a:Array.from({length:20},(_,i)=>i),b:{x:1}}],



];
const rows=cases.map(([id,source,row={}])=>{const expr=parse(source);return {id,source,row,expression:evaluate(compileExpression,expr,row),predicate:evaluate(compilePredicate,expr,row)}});
// Native AST preserves lone UTF-16 units, while shared scalar lowering
// intentionally refuses them. Verify Wode result separately without putting
// invalid UTF-16 text into a Blood UTF-8 str literal.
const utf16Boundary=[0xd800,0xdc00,[0xd800,65,0xdc00]].map(units=>{
 const source='LENGTH("'+String.fromCharCode(...(Array.isArray(units)?units:[units]))+'")';
 const expr=parse(source),row={};
 return {units:Array.from({length:source.length},(_,i)=>source.charCodeAt(i)),expression:evaluate(compileExpression,expr,row),predicate:evaluate(compilePredicate,expr,row)};
});
assert.equal(utf16Boundary[0].expression.bits,'3ff0000000000000');
assert.equal(utf16Boundary[1].expression.bits,'3ff0000000000000');
assert.equal(utf16Boundary[2].expression.bits,'4008000000000000');
const result=JSON.stringify({revision:rev,blobs,rows,utf16Boundary},null,2)+'\n';
const file=fileURLToPath(new URL('cases.json',import.meta.url));
if(mode==='--write')writeFileSync(file,result);else assert.equal(readFileSync(file,'utf8'),result);
const expected=result=>{
 switch(result.kind){
  case 'null':return '.Null';
  case 'bool':return `.Bool{value:${result.value}}`;
  case 'number':return `.Number{bits:${BigInt('0x'+result.bits)}u64}`;
  case 'text':return `.Text{value:${JSON.stringify(result.value)}}`;
  case 'document':return '.Document';
  case 'error':{
   if(result.stage==='compile'){
    const code={nonscalar:'.LowerNonFinite','unsupported-function':'.LowerUnsupported','length-arity':'.LowerArity'}[result.errorKind];
    assert(code);return code;
   }
   const code={arithmetic:'Arithmetic',nonboolean:'NonBoolean',nonscalar:'NonScalar',incomparable:'Incomparable','like-operand':'LikeOperand','length-operand':'LengthOperand','containment-operand':'ContainmentOperand'}[result.errorKind];
   assert(code);return `.${code}`;
  }
  default:throw new Error('unhandled expected outcome');
 }
};
let blood='// Generated from pinned Wode actual parser/evaluator; do not hand edit.\nnamespace wood.lang.miniquery\n\n';
blood+='priv enum SharedValueExpected{Null,Bool{value:bool},Number{bits:u64},Text{value:str},Document,LowerNonFinite,LowerUnsupported,LowerArity,Arithmetic,NonBoolean,NonScalar,Incomparable,LikeOperand,LengthOperand,ContainmentOperand}\n';
blood+='priv struct SharedValueCase{id:str,source:str,row:str,expression:SharedValueExpected,predicate:SharedValueExpected}\n';
const groups=[];for(let i=0;i<rows.length;i+=16)groups.push(rows.slice(i,i+16));
blood+='priv fn shared_value_groups()->u64{'+groups.length+'u64}\n';
blood+='priv fn shared_value_cases(group:u64)->Vec<SharedValueCase>{match group{\n';
groups.forEach((group,i)=>blood+='    '+i+'u64=>shared_value_group_'+i+'(),\n');
blood+='    _=>[],\n}}\n';
groups.forEach((group,i)=>blood+='priv fn shared_value_group_'+i+'()->Vec<SharedValueCase>{[\n'+group.map(r=>'    SharedValueCase{id:'+JSON.stringify(r.id)+',source:'+JSON.stringify(r.source)+',row:'+JSON.stringify(JSON.stringify(r.row))+',expression:'+expected(r.expression)+',predicate:'+expected(r.predicate)+'},').join('\n')+'\n]}\n');
blood+='priv fn length_unsupported_utf16_cases()->Vec<Vec<u16>>{['+utf16Boundary.map(r=>'['+r.units.map(u=>u+'u16').join(',')+']').join(',')+']}\n';
const bloodFile=fileURLToPath(new URL('../../pkg/lang/miniquery/shared_value_reference.blood',import.meta.url));
if(mode==='--write')writeFileSync(bloodFile,blood);else assert.equal(readFileSync(bloodFile,'utf8'),blood);
console.log(JSON.stringify({cases:rows.length,utf16Boundary: utf16Boundary.length,sha256:crypto.createHash('sha256').update(result).digest('hex'),bloodSha256:crypto.createHash('sha256').update(blood).digest('hex')}));
