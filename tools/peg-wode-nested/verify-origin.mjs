import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
const dir=path.dirname(fileURLToPath(import.meta.url));
const root=process.argv[2];
assert(root,"usage: node verify-origin.mjs /path/to/pinned/wode");
const origin=JSON.parse(fs.readFileSync(path.join(dir,"origin.json"),"utf8"));
const fixture=fs.readFileSync(path.join(dir,"capture.peggy"));
assert.equal(crypto.createHash("sha256").update(fixture).digest("hex"),origin.fixtureSha256);
for(const s of origin.slices){
 const source=fs.readFileSync(path.join(root,s.path));
 const hash=crypto.createHash("sha1").update(Buffer.from("blob "+source.length+"\0")).update(source).digest("hex");
 assert.equal(hash,s.blob,"upstream blob mismatch");
 const original=source.subarray(s.start,s.end);
 assert.deepEqual(original,fixture.subarray(s.fixtureStart,s.fixtureEnd));
 assert.equal(crypto.createHash("sha256").update(original).digest("hex"),s.sha256);
}
console.log(JSON.stringify({commit:origin.commit,slices:origin.slices,fixtureSha256:origin.fixtureSha256}));
