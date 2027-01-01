// Development-only pinned grammar syntax inspection. Never calls generate,
// imports grammar-referenced modules, or evaluates opaque semantic blocks.
const fs=require("node:fs"), path=require("node:path"), cp=require("node:child_process"), assert=require("node:assert/strict");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const root=process.argv[2];
assert(root,"usage: node audit-scopes.cjs /path/to/wode");
const sha=cp.execFileSync("git",["-C",root,"rev-parse","HEAD"],{encoding:"utf8"}).trim();
assert.equal(sha,"52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d");
const paths=cp.execFileSync("git",["-C",root,"ls-tree","-r","--name-only",sha,"packages/wener-miniquery/src"],{encoding:"utf8"}).trim().split("\n").filter(x=>x.endsWith(".peggy"));
function children(n){
  const out=[...(n.alternatives||n.elements||[])];
  if(n.expression)out.push(n.expression);
  if(n.delimiter)out.push(n.delimiter);
  return out;
}
const results=paths.map(file=>{
  // Read tracked immutable blob, not potentially modified working-tree content.
  const source=cp.execFileSync("git",["-C",root,"show",`${sha}:${file}`],{encoding:"utf8"});
  const ast=p.parser.parse(source);
  const count={rules:ast.rules.length,imports:ast.imports.length,initializer:!!ast.initializer,topInitializer:!!ast.topLevelInitializer,actions:0,nestedActions:0,predicates:0,predicateDirectInAction:0,predicateNestedInAction:0,predicateNoAction:0,labels:0,labelDirectInAction:0,labelOther:0,pluck:0,dynamicBounds:0,caseInsensitiveLiterals:0,unicodePropertyClasses:0};
  function walk(n,actionDepth=0,direct=false){
    if(n.type==="action"){
      ++count.actions;if(actionDepth)++count.nestedActions;
      // Direct action body elements are one lexical sequence.
      if(n.expression.type==="sequence")for(const child of n.expression.elements)walk(child,actionDepth+1,true);
      else walk(n.expression,actionDepth+1,true);
      return;
    }
    if(n.type==="labeled"){
      if(n.label!==null){++count.labels;if(direct)++count.labelDirectInAction;else ++count.labelOther;}
      if(n.pick)++count.pluck;
    }
    if(n.type==="semantic_and"||n.type==="semantic_not"){
      ++count.predicates;
      if(direct)++count.predicateDirectInAction;
      else if(actionDepth)++count.predicateNestedInAction;
      else ++count.predicateNoAction;
    }
    if(n.type==="repeated"&&[n.min,n.max].some(x=>x&&x.type!=="constant"))++count.dynamicBounds;
    if(n.type==="literal"&&n.ignoreCase)++count.caseInsensitiveLiterals;
    if(n.type==="class"&&n.parts.some(x=>x&&typeof x==="object"&&!Array.isArray(x)))++count.unicodePropertyClasses;
    for(const child of children(n))walk(child,actionDepth,false);
  }
  for(const rule of ast.rules)walk(rule.expression);
  return {file,...count};
});
console.log(JSON.stringify({wode:sha,peggy:p.VERSION,files:results},null,2));
