'use strict';

// Exact domain tags used by the independent MiniQuery Expr/Main oracle.
// In the timed path skip shape assertions already established per input;
// preserve ordering, number bits and missing ELSE without JSON coercion.
const assert=require('node:assert/strict');
const keys=(v,expected,validate)=>{if(validate)assert.deepEqual(Object.keys(v).sort(),expected.slice().sort());};
function normalize(v,validate=true){
  const n=x=>normalize(x,validate);
  if(Array.isArray(v))return v.map(n);
  if(v===undefined||v===null||typeof v==='string')return v;
  if(typeof v==='boolean')return ['bool',+v];
  if(typeof v==='number'){
    const d=new DataView(new ArrayBuffer(8));d.setFloat64(0,v,false);
    return ['f64',...Array.from({length:4},(_,i)=>d.getUint16(i*2,false))];
  }
  assert(v&&typeof v==='object');
  switch(v.type){
    case 'literal':keys(v,['type','value'],validate);return ['literal',n(v.value)];
    case 'ref':keys(v,['type','value'],validate);return ['ref',n(v.value)];
    case 'list':keys(v,['type','items'],validate);return ['list',n(v.items)];
    case 'func':keys(v,['type','name','args'],validate);return ['func',v.name,n(v.args)];
    case 'compare':case 'binary':keys(v,['type','op','left','right'],validate);return [v.type,v.op,n(v.left),n(v.right)];
    case 'logic':keys(v,['type','op','exprs'],validate);return ['logic',v.op,n(v.exprs)];
    case 'unary':keys(v,['type','op','expr'],validate);return ['unary',v.op,n(v.expr)];
    case 'case':{
      const hasElse=Object.hasOwn(v,'else');keys(v,['type','condition','cases',...(hasElse?['else']:[])],validate);
      return ['case',n(v.condition),n(v.cases),hasElse?n(v.else):undefined];
    }
    case undefined:
      if(Object.hasOwn(v,'when')){keys(v,['when','then'],validate);return ['when',n(v.when),n(v.then)];}
      throw Error('Unexpected Main object');
    default:throw Error('Unexpected Main node '+v.type);
  }
}
const units=s=>Array.from({length:s.length},(_,i)=>s.charCodeAt(i));
function project(v){
  if(v===undefined)return {kind:'undefined'};
  if(v===null)return {kind:'null'};
  if(typeof v==='string')return {kind:'text',units:units(v)};
  if(typeof v==='number'){assert(Number.isSafeInteger(v)&&v>=0);return {kind:'integer',value:v};}
  if(Array.isArray(v))return {kind:'list',items:v.map(project)};
  throw Error('Unexpected normalized value');
}
module.exports={normalize,project,units};
