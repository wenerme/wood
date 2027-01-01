// Browser-only integration: the app uses real Blood Wasm, not a JS command parser.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

test('browser UI runs the compiled woctl core, including dynamic service call', {timeout: 60000}, async () => {
  const fixture = new Map([
    ['/', [new URL('./index.html',import.meta.url),'text/html; charset=utf-8']],
    ['/host.mjs', [new URL('./host.mjs',import.meta.url),'text/javascript; charset=utf-8']],
    ['/config-store.mjs', [new URL('./config-store.mjs',import.meta.url),'text/javascript; charset=utf-8']],
  ]);
  const server = createServer(async (req,res) => {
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
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
