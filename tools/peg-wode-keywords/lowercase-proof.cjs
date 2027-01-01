// Pin the reference Unicode version. This is an exhaustive check of
// default lowercasing on individual Unicode code points (including
// isolated surrogate code units), not a Unicode case-folding table.
const assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
assert.equal(process.versions.unicode,"17.0");
const external=[];
for(let cp=0;cp<=0x10ffff;cp++){
    const lower=String.fromCodePoint(cp).toLowerCase();
    assert(lower.length>0,"unexpected empty lowercase mapping");
    if(cp>127&&/^[\x00-\x7f]+$/.test(lower))external.push([cp,lower]);
}
assert.deepEqual(external,[[0x212a,"k"]]);
assert.equal("İ".toLowerCase(),"i\u0307");
assert.equal("ı".toLowerCase(),"ı");
assert.equal("ſ".toLowerCase(),"ſ");
assert.equal("AΣ".toLowerCase(),"aς");
assert.equal("ΣA".toLowerCase(),"σa");
assert.equal("𐐀".toLowerCase(),"𐐨");
function accepts(grammar,input){
    const parser=p.generate(grammar);
    try{return [true,parser.parse(input)]}catch(e){if(e instanceof parser.SyntaxError)return [false];throw e;}
}
assert.deepEqual(accepts("start='k'i","K"),[true,"K"]);
assert.deepEqual(accepts("start='s'i","ſ"),[false]);
assert.deepEqual(accepts("start='i'i","İ"),[false]);
assert.deepEqual(accepts("start='i'i","ı"),[false]);
assert.deepEqual(accepts("start='ks'i","KS"),[true,"KS"]);
assert.deepEqual(accepts("start='ks'i","kſ"),[false]);
assert.deepEqual(accepts("start='k'i / 's'i","K"),[false]); // regex merge
assert.deepEqual(accepts("start='İ'i","İ"),[true,"İ"]); // out-of-subset
assert.deepEqual(accepts("start='İ'i","i\u0307"),[false]);
assert.deepEqual(accepts("start='𐐀'i","𐐨"),[true,"𐐨"]); // out-of-subset
console.log(JSON.stringify({node:process.version,unicode:process.versions.unicode,peggy:p.VERSION,scalars:0x110000,external}));
