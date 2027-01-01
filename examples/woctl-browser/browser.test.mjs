// Browser-only integration: the app uses real Blood Wasm, not a JS command parser.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright';

test('browser UI runs the compiled woctl core, including dynamic service call', {timeout: 60000}, async () => {
  const fixture = new Map([
    ['/', [new URL('./index.html',import.meta.url),'text/html; charset=utf-8']],
    ['/host.mjs', [new URL('./host.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/ui.mjs', [new URL('./ui.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/remote-host.mjs', [new URL('./remote-host.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/stream-host.mjs', [new URL('./stream-host.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/config-store.mjs', [new URL('./config-store.mjs',import.meta.url),'text/javascript; charset=utf-8']],
  ]);
  const method='ui_fixture_'+randomUUID().replaceAll('-',''),remoteRequests=[],slowResponses=[];
  let admitSlow,admitReplacement;
  const slowSeen=new Promise(resolve=>{admitSlow=resolve;});
  const replacementSeen=new Promise(resolve=>{admitReplacement=resolve;});
  const server = createServer(async (req,res) => {
    if(req.url==='/service/fixture/schema'&&req.method==='GET'){
      remoteRequests.push({method:'GET'});
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({tools:{[method]:{inputSchema:{type:'object'}}}}));return;
    }
    if(req.url==='/service/fixture/call'&&req.method==='POST'){
      let size=0;const chunks=[];
      try{
        for await(const chunk of req){size+=chunk.length;if(size>65536){res.writeHead(413).end();return;}chunks.push(chunk);}
        const body=Buffer.concat(chunks).toString('utf8'),toolName=JSON.parse(body).toolName;
        remoteRequests.push({method:'POST',toolName,body,authorized:req.headers.authorization!==undefined});
        if(toolName==='slow'){
          slowResponses.push(res);res.writeHead(200,{'Content-Type':'application/json'});res.flushHeaders();
          if(slowResponses.length===1)admitSlow();else admitReplacement();return;
        }
        if(toolName!==method){res.writeHead(404).end();return;}
        res.writeHead(200,{'Content-Type':'application/json'}).end('{"n":9007199254740993}');return;
      }catch{if(!res.headersSent)res.writeHead(400);res.end();return;}
    }
    const item=fixture.get(req.url);
    if(!item){res.writeHead(404).end();return;}
    try {res.writeHead(200,{'Content-Type':item[1]});res.end(await readFile(item[0]));}
    catch {res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  let browser;
  try {
    browser=await chromium.launch({headless:true});
    const page=await browser.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    await page.locator('#wasm').setInputFiles(fileURLToPath(new URL('../../target/woctl-browser.wasm',import.meta.url)));
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Loaded');
    async function run(args,env={},stdin='') {
      await page.locator('#argv').fill(JSON.stringify(args));
      await page.locator('#env').fill(JSON.stringify(env));
      await page.locator('#stdin').fill(stdin);
      await page.locator('#run').click();
      await page.waitForFunction(()=>!document.querySelector('#run').disabled);
      return {status:await page.locator('#status').textContent(),out:await page.locator('#stdout').textContent(),err:await page.locator('#stderr').textContent()};
    }
    const call=await run(['service','call','retry','delay','--input','{"attempt":3}']);
    assert.equal(call.status,'Exit 0');assert.deepEqual(JSON.parse(call.out),{delay_ms:2000});assert.equal(call.err,'');
    const describe=await run(['service','describe','retry']);
    assert.equal(describe.status,'Exit 0');assert.equal(JSON.parse(describe.out).operations[0].name,'delay');
    const echo=await run(['cat'],{},'line one\n第二行');assert.deepEqual(echo,{status:'Exit 0',out:'line one\n第二行',err:''});
    const external=await run(['env','KEY'],{KEY:'中文'});assert.equal(external.out,'中文\n');
    const bad=await run(['retry-delay','bad']);assert.equal(bad.status,'Exit 2');assert.equal(bad.out,'');assert.ok(bad.err.length>0);
    const config={current_context:'local',defaults:[],profiles:[{name:'local',entries:[]},{name:'work',entries:[]}]};
    await page.locator('#config').fill(JSON.stringify(config));
    await page.locator('#persist').check();
    const switched=await run(['context','use','work'],{TOKEN:'never-persist'});
    assert.deepEqual(switched,{status:'Exit 0',out:'work\n',err:''});
    const saved=await page.evaluate(()=>localStorage.getItem('wood.woctl.profiles.v1'));
    assert.equal(JSON.parse(saved).current_context,'work');assert.ok(!saved.includes('never-persist'));
    await page.reload();
    await page.locator('#wasm').setInputFiles(fileURLToPath(new URL('../../target/woctl-browser.wasm',import.meta.url)));
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Loaded');
    await page.locator('#config').fill(''); // force reading persisted snapshot, not form restoration
    await page.locator('#persist').check();
    assert.deepEqual(await run(['context','current']),{status:'Exit 0',out:'work\n',err:''});
    await page.locator('#config').fill('{malformed');
    assert.equal((await run(['context','use','local'])).status,'invalid-request');
    assert.equal(await page.evaluate(()=>localStorage.getItem('wood.woctl.profiles.v1')),saved);
    // The page remains local by default; choosing remote and editing a
    // fixture profile never sends a request until Run is explicitly clicked.
    assert.equal(await page.locator('#mode').inputValue(),'local');assert.deepEqual(remoteRequests,[]);
    await page.locator('#mode').selectOption('remote');
    assert.equal(await page.locator('#persist').isDisabled(),true);
    assert.equal(await page.locator('#stdin').isDisabled(),true);
    await page.locator('#config').fill('');
    await page.locator('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.equal(await page.locator('#status').textContent(),'config-required');assert.deepEqual(remoteRequests,[]);
    await page.locator('#use-origin').click();assert.equal(await page.locator('#endpoint').inputValue(),'http://127.0.0.1:'+server.address().port);
    await page.locator('#make-profile').click();await page.locator('#prepare-describe').click();
    assert.deepEqual(JSON.parse(await page.locator('#argv').inputValue()),['service','describe','fixture']);
    assert.deepEqual(remoteRequests,[]);
    await page.locator('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.equal(await page.locator('#status').textContent(),'Exit 0');
    assert.equal(JSON.parse(await page.locator('#stdout').textContent()).operations[0].name,method);
    await page.locator('#method').fill(method);await page.locator('#remote-input').fill('{"n":9007199254740993}');
    await page.locator('#prepare-call').click();await page.locator('#env').fill('{"TOKEN":"never-remote"}');
    assert.equal(remoteRequests.length,1);
    await page.locator('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.equal(await page.locator('#status').textContent(),'Exit 0');
    assert.equal(await page.locator('#stdout').textContent(),'{"n":9007199254740993}\n');
    assert.deepEqual(remoteRequests,[{method:'GET'},{method:'POST',toolName:method,body:'{"toolName":"'+method+'","input":{"n":9007199254740993}}',authorized:false}]);
    assert.equal(await page.evaluate(()=>localStorage.getItem('wood.woctl.profiles.v1')),saved);
    // Invalid external endpoint and profile mismatch are refused without any
    // Fetch. The test fixture itself only listens on literal localhost.
    await page.locator('#endpoint').fill('https://example.invalid');
    await page.locator('#run').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.match(await page.locator('#status').textContent(),/loopback endpoint required/);assert.equal(remoteRequests.length,2);
    await page.locator('#use-origin').click();
    await page.locator('#method').fill('slow');await page.locator('#remote-input').fill('{}');await page.locator('#prepare-call').click();
    await page.locator('#run').click();let timer;
    try{await Promise.race([slowSeen,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Slow UI fixture not admitted')),4000);})]);}
    finally{clearTimeout(timer);}
    assert.equal(await page.locator('#run').isDisabled(),true);assert.equal(await page.locator('#mode').isDisabled(),true);
    await page.locator('#cancel').click();await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.equal(await page.locator('#status').textContent(),'cancelled');assert.equal(await page.locator('#stdout').textContent(),'');
    assert.equal(remoteRequests.length,3);
    // Replace the selected module while a second slow invocation is active.
    // The old result may never overwrite the newly loaded module's status.
    await page.locator('#run').click();
    try{await Promise.race([replacementSeen,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Replacement fixture not admitted')),4000);})]);}
    finally{clearTimeout(timer);}
    assert.equal(await page.locator('#run').isDisabled(),true);
    await page.locator('#wasm').setInputFiles([]);
    await page.locator('#wasm').setInputFiles(fileURLToPath(new URL('../../target/woctl-browser.wasm',import.meta.url)));
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='Loaded');
    assert.equal(await page.locator('#stdout').textContent(),'');
    for(const res of slowResponses)if(!res.destroyed&&!res.writableEnded)res.end('{"late":true}');
    await page.locator('#mode').selectOption('stream');
    await page.locator('#prepare-cat').click();await page.locator('#env').fill('{}');
    const streamText='a'.repeat(16383)+'中\n';
    await page.locator('#stdin').fill(streamText);await page.locator('#run').click();
    await page.waitForFunction(()=>!document.querySelector('#run').disabled);
    assert.equal(await page.locator('#status').textContent(),'Exit 0');assert.equal(await page.locator('#stdout').textContent(),streamText);
    await page.locator('#mode').selectOption('local');await page.locator('#config').fill('');
    assert.deepEqual(await run(['retry-delay','3']),{status:'Exit 0',out:'{"delay_ms":2000}\n',err:''});
    assert.equal(remoteRequests.length,4);assert.equal(await page.evaluate(()=>localStorage.getItem('wood.woctl.profiles.v1')),saved);
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
  }
});
