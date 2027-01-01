import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {stripTypeScriptTypes} from "node:module";
const dir=path.dirname(fileURLToPath(import.meta.url));
const sha=x=>crypto.createHash("sha256").update(x).digest("hex");
function verified(name,hash,blob){
 const raw=fs.readFileSync(path.join(dir,name));
 assert.equal(sha(raw),hash);
 if(blob)assert.equal(crypto.createHash("sha1").update(Buffer.from("blob "+raw.length+"\0")).update(raw).digest("hex"),blob);
 return stripTypeScriptTypes(raw.toString("utf8"),{mode:"strip"});
}
const opt=verified("reference_optimizeSearchExpr.ts","fc05a16eb6fd9b3c1445b110f1c93275964581f7cbe859d8bd79ba1c20f66663","0b5dae3db1eb5d0463f300af85af7b55084e80d7");
const eq=verified("reference_deepEqual.ts","d4a419586c7d080f022dda578032a1fda896440bf4a36f231294f33a5cbf2e06","af19bbc4c9d2857c2ee20b0c16f2a2fb0a7194f2");
const modelOrigin=JSON.parse(fs.readFileSync(path.join(dir,"model-origin.json"),"utf8"));
const model=verified("reference_model.ts",modelOrigin.sha256);
if(process.argv[2]&&process.argv[2]!=="--write"){
 const source=fs.readFileSync(process.argv[2]);
 assert.equal(crypto.createHash("sha1").update(Buffer.from("blob "+source.length+"\0")).update(source).digest("hex"),modelOrigin.blob);
 assert.deepEqual(source.subarray(modelOrigin.start,modelOrigin.end),fs.readFileSync(path.join(dir,"reference_model.ts")));
}
const prefix="import { deepEqual } from '@wener/utils';\nimport { formatSearch } from './formatSearch';\nimport { parse } from './parser';";
assert(opt.startsWith(prefix));
const optimizer="// Exact pinned Wode optimizer; TS types/imports removed, original dependencies injected.\nexport function createOptimizer(deepEqual,formatSearch,parse){\n"+opt.slice(prefix.length).replace("export function optimizeSearchExpr","function optimizeSearchExpr")+"\nreturn optimizeSearchExpr;\n}\n";
const deepEqual="// Exact pinned Wode deepEqual.ts with only TypeScript annotations stripped.\n"+eq;
const modelModule="// Exact Wode search.test.ts evaluator slice, not a production evaluator.\nexport function createModel(){\n"+model+"\nreturn {evaluate,matches,all,not3};\n}\n";
for(const [name,rawCode] of [["reference_optimizer.mjs",optimizer],["reference_deepEqual.mjs",deepEqual],["reference_model.mjs",modelModule]]){
 const code=rawCode.split("\n").map(line=>line.replace(/[ \t]+$/,"")).join("\n");
 const p=path.join(dir,name);
 if(process.argv.includes("--write"))fs.writeFileSync(p,code);else assert.equal(fs.readFileSync(p,"utf8"),code);
 console.log(name,sha(code));
}
