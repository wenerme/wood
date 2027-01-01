import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import {fileURLToPath} from "node:url";
const d=path.dirname(fileURLToPath(import.meta.url));
const origin=JSON.parse(fs.readFileSync(path.join(d,"origin.json"),"utf8"));
const source=fs.readFileSync(process.argv[2]);
const fixture=fs.readFileSync(path.join(d,"reference_number.peggy"));
const sha=x=>crypto.createHash("sha256").update(x).digest("hex");
assert.equal(crypto.createHash("sha1").update(Buffer.from("blob "+source.length+"\0")).update(source).digest("hex"),origin.blob);
assert.equal(sha(fixture),origin.fixtureSha256);
for(const s of origin.slices){const x=source.subarray(s.start,s.end);assert.equal(sha(x),s.sha256);assert.deepEqual(x,fixture.subarray(s.fixtureStart,s.fixtureEnd))}
console.log(origin.commit,origin.blob,origin.fixtureSha256)
