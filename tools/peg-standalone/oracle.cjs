// Optional development-only oracle. Only this pinned, action-free source is
// ever compiled by Peggy; no arbitrary uploaded/imported grammar is executed.
const fs=require("node:fs"), path=require("node:path"), assert=require("node:assert/strict");
const crypto=require("node:crypto"), {spawnSync}=require("node:child_process");
assert.equal(process.argv.length,3,"usage: oracle.cjs ISOLATED_BUILD_DIRECTORY");
const work=path.resolve(process.argv[2]), artifacts=path.join(work,"artifacts");
const p=require(process.env.PEGGY_MODULE||"peggy");
assert.equal(p.VERSION,"5.1.1");
const pegPath=require.resolve(process.env.PEGGY_MODULE||"peggy");
const sha256=b=>crypto.createHash("sha256").update(b).digest("hex");
const gitBlob=b=>crypto.createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
assert.equal(gitBlob(fs.readFileSync(pegPath)),"d2a42492cf195e028f545e070173842d56579f11");
assert.equal(gitBlob(fs.readFileSync(path.join(path.dirname(pegPath),"parser.js"))),"7170350632c02f6c0755bfd4e9c7836cc8d7f1a6");
const grammar=fs.readFileSync(path.join(__dirname,"assignments.peggy"));
assert.equal(sha256(grammar),"ba8769f133a8a4b0e905799729ce12a6ee243d8b0b02e43a151b2567dbc2a3e4");
assert.deepEqual(fs.readFileSync(path.join(work,"assignments.peggy")),grammar);
const ast=p.parser.parse(grammar.toString("utf8"));
assert.equal(ast.initializer,null);
assert.equal(ast.topLevelInitializer,null);
assert.equal(ast.imports.length,0);
const allowed=new Set(["named","choice","sequence","literal","rule_ref","group","labeled",
  "text","any","simple_and","simple_not","optional","zero_or_more","one_or_more","repeated","class"]);
function check(e){
  assert(allowed.has(e.type),e.type);
  if(e.type==="literal"||e.type==="class")assert(!e.ignoreCase);
  if(e.type==="repeated")for(const b of [e.min,e.max])if(b)assert.equal(b.type,"constant");
  for(const child of e.alternatives||e.elements||[])check(child);
  if(e.expression)check(e.expression);
  if(e.delimiter)check(e.delimiter);
}
for(const r of ast.rules)check(r.expression);
const parser=p.generate(grammar.toString("utf8"),{allowedStartRules:["document","entry"]});

const read=name=>JSON.parse(fs.readFileSync(path.join(artifacts,name),"utf8"));
const graph=read("graph.json"), parserInfo=read("parser-info.json"), appInfo=read("app-info.json");
assert.equal(graph.schema_version,1);
assert.equal(graph.ok,true);assert.equal(graph.workspace,true);assert.equal(graph.command,"graph");
assert.equal(graph.root,work);assert.equal(graph.toolchain,"0.0.30");
assert.deepEqual(graph.members.map(m=>m.name).sort(),["standalone.assignments","standalone.assignments.app"]);
const library=graph.members.find(m=>m.name==="standalone.assignments");
const app=graph.members.find(m=>m.name==="standalone.assignments.app");
assert.deepEqual([library.dir,library.deps,library.test_deps],["parser",[],[]]);
assert.deepEqual([app.dir,app.deps.map(e=>[e.name,e.kind,e.target]),app.test_deps],["app",[["standalone.assignments","workspace","standalone.assignments"]],[]]);
assert.deepEqual([parserInfo.name,parserInfo.source.kind,parserInfo.source.path,parserInfo.caps,parserInfo.deps,parserInfo.allow_ffi],["standalone.assignments","workspace","parser",[],[],false]);
assert.deepEqual([appInfo.name,appInfo.source.kind,appInfo.source.path,[...appInfo.caps].sort(),appInfo.deps],["standalone.assignments.app","workspace","app",["Env","Stdio"],["standalone.assignments"]]);
assert.deepEqual(fs.readFileSync(path.join(work,"package.lock")),fs.readFileSync(path.join(artifacts,"lock-before")));
const generated=fs.readFileSync(path.join(work,"parser/generated.blood"));
assert.deepEqual(generated,fs.readFileSync(path.join(artifacts,"regenerated.blood")));
const binary=path.join(artifacts,"assignments");

function run(input,args=[]){
  // An already built executable, deliberately without compiler/Node/Woody
  // on its PATH. The oracle itself is separate development tooling.
  // File-backed stdin avoids a Node spawnSync EPIPE race when the
  // executable rejects CLI flags before consuming stdin. The app still
  // reads its normal stdin; the script separately verifies a real pipe.
  const inputPath=path.join(artifacts,"oracle-input.bin");
  fs.writeFileSync(inputPath,input);
  const fd=fs.openSync(inputPath,"r");
  try {
    const result=spawnSync(binary,args,{stdio:[fd,"pipe","pipe"],encoding:"utf8",env:{...process.env,PATH:"/nonexistent"},timeout:3000});
    assert.ifError(result.error);assert.equal(result.signal,null);
    return result;
  } finally {
    fs.closeSync(fd);
    fs.unlinkSync(inputPath);
  }
}
function failure(result,code,kind){
  assert.equal(result.status,code);assert.equal(result.stdout,"");
  assert.deepEqual(JSON.parse(result.stderr),{kind});
}
function expected(value,single){
  const items=single?[value]:value;
  assert(Array.isArray(items));
  return items.map(pair=>{
    assert(Array.isArray(pair));assert.equal(pair.length,2);
    assert.equal(typeof pair[0],"string");assert.equal(typeof pair[1],"string");
    return {key:pair[0],value:pair[1]};
  });
}
const inputs=new Set([""," ","\n","a=1","a = 1"," a=1 "," name=hello ",
  "name=\"hello world\";count=42","a=1;b=2","a=1\r\nb=2","a=1\nb=2",
  "a=1; b=2; c=3","a=1;a=2","a=\"雪😀\";a=\"\"","a=\"x;y=z\"","a=\"\\path\"",
  "a=\"\t\"","a=\"雪😀\"","a=\"\n\"","a=\"unterminated","a=","a=;","a==1",
  "a=1;","a=1\n","a=1\n\n","a=1\r\n \t","a=1;\n","a=1\r","a=1;;b=2",";a=1","a=1 b=2","a=1; b=","a=1\r\r\nb=2",
  "a=1\t;\tb=2","a=1\t","a=b.c-d","a=😀","雪=1","1a=2","bad key=2","a=1;\n b=2"]);
for(const key of ["a","_x","alpha.beta","alpha-2","key_9","1bad","雪","x.y z"])
 for(const value of ["x","0","-4.5","\"x y\"","\"雪😀\"","\"\"","","x:y"])
  inputs.add(key+"="+value);
const counts={document:{accepted:0,rejected:0},entry:{accepted:0,rejected:0},default:{accepted:0,rejected:0}};
for(const input of inputs){
  for(const mode of ["document","entry","default"]){
    const start=mode==="default"?"document":mode;
    let value,accepted;
    try{value=parser.parse(input,{startRule:start});accepted=true;}
    catch(e){if(!(e instanceof parser.SyntaxError))throw e;accepted=false;}
    const got=run(input,mode==="default"?[]:[mode]);
    if(accepted){
      assert.equal(got.status,0,JSON.stringify({input,mode,stderr:got.stderr}));
      assert.equal(got.stderr,"");
      assert.deepEqual(JSON.parse(got.stdout),expected(value,start==="entry"),JSON.stringify({input,mode}));
      counts[mode].accepted++;
    }else{
      failure(got,2,"syntax-rejected");counts[mode].rejected++;
    }
  }
}
const controls=[
  ["a=1",["missing"],2,"invalid-start-rule"],
  ["a=1",["document","0"],3,"step-limit"],
  ["a=1",["document","1000000","0"],3,"depth-limit"],
  ["a=1",["document","1000000","256","1"],3,"input-limit"],
  ["a=1",["document","1000001"],2,"invalid-limits"],
  ["a=1",["document","bad"],2,"invalid-limits"],
  ["a=1",["document","1","2","3","4"],2,"usage"],
  [Buffer.from([0xc0,0xaf]),[],2,"invalid-utf8"],
  [Buffer.alloc(65537,0x61),[],3,"host-input-limit"]
];
for(const [input,args,code,kind] of controls)failure(run(input,args),code,kind);
console.log(JSON.stringify({peggy:p.VERSION,compiler:fs.readFileSync(path.join(artifacts,"compiler.version"),"utf8").trim(),
  grammar_sha256:sha256(grammar),generated_sha256:sha256(generated),generated_bytes:generated.length,
  graph_members:graph.members.map(m=>({name:m.name,dir:m.dir,deps:m.deps})),
  case_count:inputs.size*3,counts,controls:controls.length,
  compiler_path_removed_for_runtime:true,lock_unchanged:true},null,2));
