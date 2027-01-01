import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import path from "node:path";
import {fileURLToPath} from "node:url";
const dir=path.dirname(fileURLToPath(import.meta.url));
assert.equal(process.argv.length,3,"usage: node verify-origin.mjs /path/to/pinned/upstream/parser.peggy");
const origin=JSON.parse(fs.readFileSync(path.join(dir,"origin.json"),"utf8"));
const source=fs.readFileSync(process.argv[2]);
const hash=crypto.createHash("sha1").update(Buffer.from("blob "+source.length+"\0")).update(source).digest("hex");
assert.equal(hash,origin.blob,"upstream blob mismatch");
const fixture=fs.readFileSync(path.join(dir,"capture.peggy"));
assert.equal(crypto.createHash("sha256").update(fixture).digest("hex"),origin.fixtureSha256);
for(const s of origin.slices){
  const original=source.subarray(s.start,s.end);
  assert.deepEqual(original,fixture.subarray(s.fixtureStart,s.fixtureEnd),"upstream slice changed");
  assert.equal(crypto.createHash("sha256").update(original).digest("hex"),s.sha256);
}
const init=fs.readFileSync(path.join(dir,"reference_init.peggy"));
assert.equal(crypto.createHash("sha256").update(init).digest("hex"),origin.referenceInitSha256);
for(const helper of origin.referenceHelpers){
 assert.deepEqual(source.subarray(helper.start,helper.end),init.subarray(helper.fixtureStart,helper.fixtureEnd),"upstream reference helper changed");
 assert.equal(crypto.createHash("sha256").update(source.subarray(helper.start,helper.end)).digest("hex"),helper.sha256);
}
console.log(JSON.stringify({commit:origin.commit,blob:origin.blob,slices:origin.slices,referenceHelpers:origin.referenceHelpers,fixtureSha256:origin.fixtureSha256,referenceInitSha256:origin.referenceInitSha256}));
