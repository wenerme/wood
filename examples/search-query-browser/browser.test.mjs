// Authorized hosted Chromium only; no local policy workaround or launch flags.
import assert from "node:assert/strict";
import {test} from "node:test";
import {readFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {chromium} from "playwright";
import {CORPUS_SHA256} from "./preflight.mjs";
test("typed Main preflight executes inside actual browser renderer",{timeout:120000},async()=>{
  const [wasmPath,corpusPath]=[process.env.SEARCH_QUERY_WASM,process.env.SEARCH_QUERY_CORPUS];
  assert(wasmPath&&corpusPath);
  const [wasm,corpus]=await Promise.all([readFile(wasmPath),readFile(corpusPath)]);
  assert.equal(createHash("sha256").update(corpus).digest("hex"),CORPUS_SHA256);
  const files=new Map([
    ["/",["<!doctype html><meta charset=utf-8><title>Typed Search bridge</title>","text/html; charset=utf-8"]],
    ["/search-query-browser/preflight.mjs",[await readFile(new URL("./preflight.mjs",import.meta.url)),"text/javascript"]],
    ["/peg-query-browser/host.mjs",[await readFile(new URL("../peg-query-browser/host.mjs",import.meta.url)),"text/javascript"]],
    ["/peg-query-browser/workspace.mjs",[await readFile(new URL("../peg-query-browser/workspace.mjs",import.meta.url)),"text/javascript"]],
    ["/search.wasm",[wasm,"application/wasm"]],
    ["/corpus.json",[corpus,"application/json"]],
  ]);
  const server=createServer((req,res)=>{
    const item=files.get(req.url);
    if(!item){res.writeHead(404).end();return;}
    res.writeHead(200,{"Content-Type":item[1]}).end(item[0]);
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
  let browser;
  try{
    browser=await chromium.launch({headless:true});
    const page=await browser.newPage();
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto("http://127.0.0.1:"+server.address().port+"/");
    const result=await page.evaluate(async()=>{
      const {preflight}=await import("/search-query-browser/preflight.mjs");
      return preflight(await (await fetch("/search.wasm")).arrayBuffer(),await (await fetch("/corpus.json")).json());
    });
    assert.equal(result.cases,512);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify(result));
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
