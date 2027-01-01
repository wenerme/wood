// Hosted browser acceptance only. Do not run with an unauthorized local
// executable or any sandbox-disabling flags.
import assert from "node:assert/strict";
import {test} from "node:test";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

test("browser runs genuine PEG query and the official UTF16 corpus", {timeout:60000}, async()=>{
  const wasm=process.env.PEG_QUERY_WASM;
  const corpus=process.env.PEG_QUERY_CORPUS;
  assert(wasm&&corpus);
  const files=new Map([
    ["/",[new URL("./index.html",import.meta.url),"text/html; charset=utf-8"]],
    ["/host.mjs",[new URL("./host.mjs",import.meta.url),"text/javascript; charset=utf-8"]],
    ["/peg-query.wasm",[wasm,"application/wasm"]],
    ["/corpus.json",[corpus,"application/json"]],
  ]);
  const server=createServer(async(req,res)=>{
    const entry=files.get(req.url);
    if(!entry){res.writeHead(404).end();return;}
    try{const data=await readFile(entry[0]);res.writeHead(200,{"Content-Type":entry[1]}).end(data)}
    catch{res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
  let browser;
  try{
    browser=await chromium.launch({headless:true});
    const page=await browser.newPage();
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto("http://127.0.0.1:"+server.address().port+"/");
    await page.waitForFunction(()=>document.querySelector("#status").textContent==="Ready");
    await page.locator("#input").fill("x");await page.locator("#start").selectOption("nested");
    await page.locator("#run").click();
    assert.deepEqual(JSON.parse(await page.locator("#output").textContent()),{kind:"accepted",value:{kind:"text",units:[120]}});
    // No JS parser; use the very same exported WASM bridge with raw code
    // units that cannot be represented reliably through a pasted form.
    const result=await page.evaluate(async()=>{
      const {loadPegQuery}=await import("/host.mjs");
      const q=await loadPegQuery(await (await fetch("/peg-query.wasm")).arrayBuffer());
      const reference=await (await fetch("/corpus.json")).json();
      for(const c of reference.cases){
        const start=c.start===0?undefined:c.start===1?"nested":c.start===2?"empty":"start";
        const actual=q.query(new Uint16Array(c.units),{start});
        const want=c.accepted?{kind:"accepted",value:c.value}:{kind:"rejected"};
        if(JSON.stringify(actual)!==JSON.stringify(want))return {mismatch:c,actual};
      }
      return {cases:reference.cases.length,
              limit:q.query("seq:ab",{limits:{maxSteps:0}}),
              overflow:q.query("seq:ab",{outputCapacity:1}),
              stats:q.stats()};
    });
    assert.equal(result.cases,676,JSON.stringify(result.mismatch));
    assert.deepEqual(result.limit,{kind:"error",error:"step-limit"});
    assert.deepEqual(result.overflow,{abiError:"output-limit"});
    assert.equal(result.stats.liveAllocations,0);
    assert.equal(result.stats.allocations,result.stats.frees);
    assert.deepEqual(errors,[]);
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
