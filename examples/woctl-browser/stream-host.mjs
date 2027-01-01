const encoder = new TextEncoder();
export const STREAM_CHUNK_BYTES = 16384;
const REQUEST_LIMIT = 1 << 20;
const statuses = new Map([[-1,'invalid-request'],[-2,'output-limit'],[-3,'io-failure'],[-4,'unsupported-command'],[-5,'invalid-handle'],[-6,'cancelled']]);
function checkedString(value, description) {
  if (typeof value !== 'string' || !value.isWellFormed()) throw new TypeError(description+' must be a well-formed string');
  return value;
}
function encodeInvocation(argv, env) {
  if (!Array.isArray(argv) || !env || typeof env !== 'object' || Array.isArray(env)) throw new TypeError('Invalid argv/env container');
  const bytes = encoder.encode(JSON.stringify({argv:Array.from(argv,x=>checkedString(x,'argument')),env:Object.fromEntries(Object.entries(env).map(([k,v])=>[checkedString(k,'env key'),checkedString(v,'env value')]))}));
  if (bytes.length > REQUEST_LIMIT) throw new RangeError('Request exceeds 1MiB');
  return bytes;
}
function assertActive(signal) {if(signal?.aborted) throw signal.reason ?? new DOMException('Aborted','AbortError');}
// Per-wait listeners removed even on abort.
function awaitActive(value,signal) {
  if(!signal)return Promise.resolve(value);
  return new Promise((resolve,reject)=>{
    let ended=false;
    const finish=(handler,result)=>{if(ended)return;ended=true;signal.removeEventListener('abort',onAbort);handler(result);};
    const onAbort=()=>finish(reject,signal.reason??new DOMException('Aborted','AbortError'));
    signal.addEventListener('abort',onAbort,{once:true});
    Promise.resolve(value).then(x=>finish(resolve,x),e=>finish(reject,e));
    if(signal.aborted)onAbort();
  });
}
function abiError(status){if(!statuses.has(status))throw new Error('Unexpected stream ABI status: '+status);return {abiError:statuses.get(status)};}
export async function loadWoodCliStream(wasm){
  const module=wasm instanceof WebAssembly.Module?wasm:await WebAssembly.compile(wasm);
  if(WebAssembly.Module.imports(module).length!==0)throw new TypeError('Streaming CLI accepts no host imports');
  const required=['memory','blood_alloc','blood_free','wood_cli_browser_stream_start','wood_cli_browser_stream_step','wood_cli_browser_stream_cancel','wood_cli_browser_stream_close'];
  const names=new Set(WebAssembly.Module.exports(module).map(x=>x.name));
  if(!required.every(name=>names.has(name)))throw new TypeError('Unexpected Wood streaming ABI');
  return {async run(argv,{env={},stdin,onStdout,signal}={}){
    const request=encodeInvocation(argv,env);
    if(!(stdin instanceof ReadableStream))throw new TypeError('stdin must be a ReadableStream');
    if(typeof onStdout!=='function')throw new TypeError('onStdout is required');
    if(signal!==undefined&&!(signal instanceof AbortSignal))throw new TypeError('signal must be an AbortSignal');
    if(signal?.aborted)return {abiError:'cancelled'};
    // Fresh instance each invocation; retired handles cannot reach later memory.
    const {exports:e}=await WebAssembly.instantiate(module,{});e.__wasm_call_ctors?.();
    const allocations=[];let handle,reader,terminal=false,trapped=false;
    function guest(call){try{return call();}catch(error){trapped=true;throw error;}}
    function allocate(length){const n=Math.max(length,1),ptr=guest(()=>e.blood_alloc(n,16))>>>0;if(!ptr)throw new Error('WASM allocation failed');allocations.push([ptr,n]);return ptr;}
    const put=(ptr,bytes)=>new Uint8Array(e.memory.buffer,ptr,bytes.length).set(bytes);
    try{
      assertActive(signal);
      const req=allocate(request.length),hptr=allocate(8),inptr=allocate(STREAM_CHUNK_BYTES),outptr=allocate(STREAM_CHUNK_BYTES),lenptr=allocate(4);
      put(req,request);new DataView(e.memory.buffer).setBigUint64(hptr,0n,true);
      const start=guest(()=>e.wood_cli_browser_stream_start(req,request.length,hptr));if(start!==0)return abiError(start);
      handle=new DataView(e.memory.buffer).getBigUint64(hptr,true);if(handle===0n)throw new Error('Guest returned invalid zero handle');
      reader=stdin.getReader();
      for(;;){
        assertActive(signal);
        const input=await awaitActive(reader.read(),signal);assertActive(signal);
        const eof=input.done,chunk=eof?new Uint8Array():input.value;
        if(!(chunk instanceof Uint8Array)||(!eof&&(!chunk.length||chunk.length>STREAM_CHUNK_BYTES)))throw new RangeError('stdin chunks must contain 1..16384 bytes');
        put(inptr,chunk);new DataView(e.memory.buffer).setUint32(lenptr,0,true);
        const status=guest(()=>e.wood_cli_browser_stream_step(handle,inptr,chunk.length,eof?1:0,outptr,STREAM_CHUNK_BYTES,lenptr));
        if(status!==0&&status!==1)return abiError(status);
        const n=new DataView(e.memory.buffer).getUint32(lenptr,true);
        if(n>STREAM_CHUNK_BYTES||(!eof&&status===1)||(eof&&status===0))throw new Error('Invalid stream guest status or output length');
        if(n){assertActive(signal);const bytes=new Uint8Array(e.memory.buffer,outptr,n).slice();await awaitActive(onStdout(bytes),signal);assertActive(signal);}
        if(status===1){terminal=true;return {exitCode:0};}
      }
    }catch(error){if(signal?.aborted)return {abiError:'cancelled'};throw error;}
    finally{
      if(reader){if(!terminal)void reader.cancel(signal?.reason).catch(()=>{});reader.releaseLock();}
      // Never re-enter a guest that has trapped. Explicitly cancel/close normal sessions.
      if(!trapped){
        if(handle!==undefined){if(!terminal)guest(()=>e.wood_cli_browser_stream_cancel(handle));guest(()=>e.wood_cli_browser_stream_close(handle));}
        for(const [ptr,n] of allocations.reverse())guest(()=>e.blood_free(ptr,n));
      }
    }
  }};
}
