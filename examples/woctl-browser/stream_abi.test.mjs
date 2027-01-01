// Direct compiled guest ABI regression. Does not share the JS stream driver
// implementation or emulate CLI behavior; invokes the real Blood exports.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';

const wasm = await WebAssembly.compile(await readFile(new URL('../../target/woctl-browser.wasm', import.meta.url)));

test('freestanding CatSession ABI emits before EOF, bounds claims, cancels and retires handles', async () => {
  assert.deepEqual(WebAssembly.Module.imports(wasm), []);
  const e = (await WebAssembly.instantiate(wasm, {})).exports;
  e.__wasm_call_ctors?.();
  const allocated = [];
  function alloc(length) {
    const address = e.blood_alloc(length, 16) >>> 0;
    assert.ok(address > 0);
    allocated.push([address,length]);
    return address;
  }
  const request = alloc(4096), handleOut = alloc(8), input = alloc(16385),
    output = alloc(16384), outputLength = alloc(4);
  const handles = new Set();
  const view = () => new DataView(e.memory.buffer);
  function start(argv) {
    const bytes = new TextEncoder().encode(JSON.stringify({argv,env:{WOCTL_CONTEXT:'ignored'}}));
    new Uint8Array(e.memory.buffer, request, bytes.length).set(bytes);
    view().setBigUint64(handleOut, 999n, true);
    const status = e.wood_cli_browser_stream_start(request, bytes.length, handleOut);
    const handle = view().getBigUint64(handleOut, true);
    if (status === 0) handles.add(handle);
    else assert.equal(handle, 0n);
    return {status,handle};
  }
  function step(handle, bytes, eof, cap=16384) {
    new Uint8Array(e.memory.buffer,input,bytes.length).set(bytes);
    view().setUint32(outputLength, 999, true);
    const status = e.wood_cli_browser_stream_step(handle,input,bytes.length,eof?1:0,output,cap,outputLength);
    const n = view().getUint32(outputLength,true);
    assert.ok(n <= cap);
    return {status,bytes:new Uint8Array(e.memory.buffer,output,n).slice()};
  }
  const result = (status, bytes=[]) => ({status,bytes:Uint8Array.from(bytes)});
  function close(handle) {
    assert.equal(e.wood_cli_browser_stream_close(handle),0);
    handles.delete(handle);
  }

  try {
    for (const args of [[], ['env','X'], ['--help'], ['cat','unexpected']]) {
      assert.equal(start(args).status, -4);
    }
    new Uint8Array(e.memory.buffer,request,1).set([123]);
    view().setBigUint64(handleOut,999n,true);
    assert.equal(e.wood_cli_browser_stream_start(request,1,handleOut),-1);
    assert.equal(view().getBigUint64(handleOut,true),0n);

    const a = start(['cat']), b = start(['--context','ignored','cat']);
    assert.equal(a.status,0);
    assert.equal(b.status,0);
    assert.notEqual(a.handle,b.handle);
    assert.ok(a.handle !== 0n && b.handle !== 0n);
    assert.deepEqual(step(a.handle,[0,255,128],false),result(0,[0,255,128]));
    assert.deepEqual(step(b.handle,[4,5],false),result(0,[4,5]));
    assert.deepEqual(step(a.handle,[],false),result(-1));
    assert.deepEqual(step(a.handle,new Uint8Array(16385),false),result(-1));
    assert.deepEqual(step(a.handle,[1,2],true,1),result(-2));
    const large = Uint8Array.from({length:16384},(_,i)=>i%256);
    assert.deepEqual(step(a.handle,large,false),{status:0,bytes:large});
    assert.deepEqual(step(a.handle,[9],true),result(1,[9]));
    assert.deepEqual(step(a.handle,[],true),result(-5));
    assert.equal(e.wood_cli_browser_stream_cancel(a.handle),-5);

    assert.equal(e.wood_cli_browser_stream_cancel(b.handle),0);
    assert.deepEqual(step(b.handle,[6],false),result(-6));
    assert.equal(e.wood_cli_browser_stream_cancel(b.handle),-5);
    close(a.handle);
    close(b.handle);
    assert.equal(e.wood_cli_browser_stream_close(a.handle),-5);
    const next = start(['cat']);
    assert.equal(next.status,0);
    assert.notEqual(next.handle,a.handle);
    assert.notEqual(next.handle,b.handle);
    assert.deepEqual(step(a.handle,[8],false),result(-5));
    assert.deepEqual(step(next.handle,[],true,0),result(1));
    close(next.handle);
  } finally {
    for (const handle of handles) e.wood_cli_browser_stream_close(handle);
    for (const [address,length] of allocated.reverse()) e.blood_free(address,length);
  }
});
