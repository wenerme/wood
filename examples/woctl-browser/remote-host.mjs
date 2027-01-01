// Bounded async host for the freestanding Blood step/resume remote ABI.
// No command/request construction in JS; Blood owns declarations and results.
const encoder=new TextEncoder();
const decoder=new TextDecoder('utf-8',{fatal:true});
export const REMOTE_LIMIT=1<<20;
const ABI_ERRORS=new Map([[-1,'invalid-request'],[-2,'output-limit'],[-3,'io-failure'],[-4,'unsupported-command'],[-5,'invalid-handle'],[-6,'cancelled']]);
const OPERATIONS=new Map([['wode.service.schema',['GET','schema']],['wode.service.call',['POST','call']],['wode.service.call-bound',['POST','call-bound']]]);
const ABI=['start','next','resume','finish','cancel','close'].map(name=>'wood_cli_browser_remote_'+name);
function abiError(code){if(!ABI_ERRORS.has(code))throw new Error('Unexpected remote ABI status');return {abiError:ABI_ERRORS.get(code)};}
function integer(value,name,min,max){if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError(name+' out of range');return value;}
function text(value,name){if(typeof value!=='string'||!value.isWellFormed())throw new TypeError(name+' must be a well-formed string');return value;}
function exact(value,fields){return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===fields.length&&fields.every(k=>Object.hasOwn(value,k));}
function approvedEndpoint(value){
  if(typeof value!=='string'||!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(value))throw new TypeError('Explicit literal loopback endpoint required');
  const port=Number(value.slice(value.lastIndexOf(':')+1));integer(port,'port',1,65535);
  return {raw:value,origin:new URL(value).origin};
}
function encodeInvocation(argv,env,config){
  if(!Array.isArray(argv)||!env||typeof env!=='object'||Array.isArray(env)||config===undefined)throw new TypeError('Explicit argv, env and configuration required');
  if(Object.hasOwn(env,'WOCTL_REMOTE_AUTHORIZATION'))throw new TypeError('Authorization must be host-only');
  const bytes=encoder.encode(JSON.stringify({argv:Array.from(argv,v=>text(v,'argument')),
    env:Object.fromEntries(Object.entries(env).map(([k,v])=>[text(k,'env key'),text(v,'env value')])),
    config_json:text(typeof config==='string'?config:JSON.stringify(config),'configuration JSON')}));
  integer(bytes.length,'invocation length',1,REMOTE_LIMIT);return bytes;
}
function assertActive(signal){if(signal.aborted)throw signal.reason??new DOMException('Aborted','AbortError');}
function awaitActive(value,signal){
  return new Promise((resolve,reject)=>{
    let settled=false;
    const finish=(f,v)=>{if(settled)return;settled=true;signal.removeEventListener('abort',abort);f(v);};
    const abort=()=>finish(reject,signal.reason??new DOMException('Aborted','AbortError'));
    signal.addEventListener('abort',abort,{once:true});
    Promise.resolve(value).then(v=>finish(resolve,v),e=>finish(reject,e));
    if(signal.aborted)abort();
  });
}
function stopBody(body){try{if(body&&!body.locked)void Promise.resolve(body.cancel()).catch(()=>{});}catch{/* cleanup best effort */}}
function stopReader(reader){try{void Promise.resolve(reader.cancel()).catch(()=>{});}catch{/* cleanup best effort */}}
class TransportFailure extends Error{constructor(code){super(code);this.code=code;}}
function parseDeclaration(raw,approved,authorization){
  let declaration;try{declaration=JSON.parse(decoder.decode(raw));}catch{throw new TransportFailure('invalid-declaration');}
  if(!exact(declaration,['operation_id','method','url','headers','body']))throw new TransportFailure('invalid-declaration');
  const operation=OPERATIONS.get(declaration.operation_id);
  if(!operation||declaration.method!==operation[0]||typeof declaration.url!=='string'||!Array.isArray(declaration.headers))throw new TransportFailure('invalid-declaration');
  if(/[\u0000-\u0020\u007f\\]/.test(declaration.url))throw new TransportFailure('invalid-declaration');
  let url;try{url=new URL(declaration.url);}catch{throw new TransportFailure('invalid-declaration');}
  // Fetch itself normalizes authority syntax. Raw prefix + origin both must
  // match the approved loopback endpoint; never derive this approval from WASM.
  if(!declaration.url.startsWith(approved.raw+'/')||url.origin!==approved.origin||url.hash||url.search||url.username||url.password){
    throw new TransportFailure('endpoint-not-allowed');
  }
  const parts=url.pathname.split('/');
  if(parts.length!==4||parts[1]!=='service'||!parts[2]||parts[3]!==operation[1])throw new TransportFailure('invalid-declaration');
  const headers=new Headers(),seen=new Set();
  for(const header of declaration.headers){
    if(!exact(header,['name','value'])||typeof header.name!=='string'||typeof header.value!=='string')throw new TransportFailure('invalid-declaration');
    const name=header.name.toLowerCase();
    // Closed metadata allowlist for the current Wode operations. Credentials
    // are injected by the host only after the exact endpoint check.
    if(!['accept','content-type'].includes(name)||seen.has(name))throw new TransportFailure('invalid-declaration');
    try{headers.set(name,header.value);}catch{throw new TransportFailure('invalid-declaration');}seen.add(name);
  }
  if(authorization!==undefined){try{headers.set('authorization',authorization);}catch{throw new TransportFailure('invalid-authorization');}}
  let body;
  if(operation[0]==='GET'){if(declaration.body!==null)throw new TransportFailure('invalid-declaration');}
  else{
    if(typeof declaration.body!=='string'||!declaration.body.isWellFormed())throw new TransportFailure('invalid-declaration');
    body=encoder.encode(declaration.body);
    if(body.length>REMOTE_LIMIT)throw new TransportFailure('request-limit');
  }
  return {url:declaration.url,method:operation[0],headers,body};
}
async function readResponse(response,expected,signal,max){
  if(!response||!Number.isInteger(response.status)||response.status<100||response.status>599){
    stopBody(response?.body);throw new TransportFailure('invalid-response');
  }
  if(response.redirected||(response.status>=300&&response.status<400)||response.type==='opaqueredirect'){
    stopBody(response.body);throw new TransportFailure('redirect-rejected');
  }
  if(response.url){
    try{if(new URL(response.url).href!==new URL(expected).href)throw new Error();}
    catch{stopBody(response.body);throw new TransportFailure('redirect-rejected');}
  }
  // The guest owns HTTP status interpretation; no error body is needed and
  // it must not leak into diagnostics. 204 likewise decodes as explicit null.
  if(response.status<200||response.status>=300||response.status===204){stopBody(response.body);return new Uint8Array();}
  const length=response.headers?.get('content-length');
  if(length!==null&&length!==undefined&&(!/^\d+$/.test(length)||Number(length)>max)){
    stopBody(response.body);throw new TransportFailure('response-limit');
  }
  if(!response.body)return new Uint8Array();
  const reader=response.body.getReader();
  const bytes=new Uint8Array(max);let offset=0,empty=0,done=false;
  try{
    for(;;){
      assertActive(signal);
      const chunk=await awaitActive(reader.read(),signal);
      if(chunk.done){done=true;return bytes.subarray(0,offset);}
      if(!(chunk.value instanceof Uint8Array))throw new TransportFailure('invalid-response');
      if(chunk.value.length===0){if(++empty>64)throw new TransportFailure('invalid-response');continue;}
      empty=0;
      if(chunk.value.length>max-offset)throw new TransportFailure('response-limit');
      bytes.set(chunk.value,offset);offset+=chunk.value.length;
    }
  }finally{
    if(!done)stopReader(reader);
    try{reader.releaseLock();}catch{/* retired reader */}
  }
}
async function fetchOne(fetchImpl,declaration,signal,max){
  assertActive(signal);
  const pending=Promise.resolve().then(()=>{
    assertActive(signal);
    return fetchImpl(declaration.url,{method:declaration.method,headers:declaration.headers,body:declaration.body,signal,
      redirect:'error',credentials:'omit',cache:'no-store',mode:'cors',referrerPolicy:'no-referrer'});
  });
  // Injected Fetch may ignore AbortSignal. Even then, a late response body
  // is discarded and cannot resume a retired ABI invocation.
  void pending.then(response=>{if(signal.aborted)stopBody(response?.body);},()=>{});
  const response=await awaitActive(pending,signal);
  if(signal.aborted){stopBody(response?.body);assertActive(signal);}
  return {status:response.status,bytes:await readResponse(response,declaration.url,signal,max)};
}
function hostAbort(signal,timeoutMs){
  const controller=new AbortController();let cause;
  const abort=(kind)=>{if(controller.signal.aborted)return;cause=kind;controller.abort(new DOMException(kind,'AbortError'));};
  const external=()=>abort('cancelled');
  signal?.addEventListener('abort',external,{once:true});
  if(signal?.aborted)external();
  const timer=setTimeout(()=>abort('timeout'),timeoutMs);
  return {signal:controller.signal,cause:()=>cause,close(){clearTimeout(timer);signal?.removeEventListener('abort',external);}};
}

export async function loadWoodCliRemote(wasm,{endpoint,fetchImpl=globalThis.fetch,maxResponseBytes=REMOTE_LIMIT,timeoutMs=5000}={}){
  const approved=approvedEndpoint(endpoint);
  integer(maxResponseBytes,'response limit',1,REMOTE_LIMIT);
  integer(timeoutMs,'timeout',1,60000);
  if(typeof fetchImpl!=='function')throw new TypeError('Fetch implementation required');
  const module=wasm instanceof WebAssembly.Module?wasm:await WebAssembly.compile(wasm);
  if(WebAssembly.Module.imports(module).length!==0)throw new TypeError('Remote CLI requires no host imports');
  const exports=new Set(WebAssembly.Module.exports(module).map(x=>x.name));
  if(!['memory','blood_alloc','blood_free',...ABI].every(name=>exports.has(name)))throw new TypeError('Unexpected Wood remote ABI');
  return {async run(argv,{env={},config,stdin,authorization,signal,stdoutCapacity=65536,stderrCapacity=65536}={}){
    const request=encodeInvocation(argv,env,config);
    // No JS parsing or coercion of command input. New guest export accepts
    // bounded raw bytes; an older guest remains usable without stdin.
    if(stdin!==undefined){
      if(!(stdin instanceof Uint8Array))throw new TypeError('stdin must be Uint8Array');
      integer(stdin.byteLength,'stdin length',0,REMOTE_LIMIT);
      if(!exports.has('wood_cli_browser_remote_start_with_stdin'))return {abiError:'stdin-not-supported'};
    }
    const input=stdin===undefined?undefined:new Uint8Array(stdin);
    if(authorization!==undefined){text(authorization,'authorization');integer(encoder.encode(authorization).length,'authorization length',1,8192);}
    if(signal!==undefined&&!(signal instanceof AbortSignal))throw new TypeError('signal must be an AbortSignal');
    integer(stdoutCapacity,'stdout capacity',0,REMOTE_LIMIT);integer(stderrCapacity,'stderr capacity',0,REMOTE_LIMIT);
    if(signal?.aborted)return {abiError:'cancelled'};
    const abort=hostAbort(signal,timeoutMs);
    let e,handle,trapped=false,finished=false,transportError;
    const allocations=[];
    function guest(call){try{return call();}catch(error){trapped=true;throw error;}}
    function allocate(length){const n=Math.max(length,1),ptr=guest(()=>e.blood_alloc(n,16))>>>0;if(!ptr)throw new Error('WASM allocation failed');allocations.push([ptr,n]);return ptr;}
    const put=(pointer,data)=>new Uint8Array(e.memory.buffer,pointer,data.length).set(data);
    const get=(pointer,length)=>new Uint8Array(e.memory.buffer,pointer,length).slice();
    const view=()=>new DataView(e.memory.buffer);
    try{
      // Fresh instance every invocation: stale ids cannot access later memory.
      const instantiated=await awaitActive(WebAssembly.instantiate(module,{}),abort.signal);
      e=instantiated.exports;guest(()=>e.__wasm_call_ctors?.());assertActive(abort.signal);
      const req=allocate(request.length),hptr=allocate(8),decl=allocate(REMOTE_LIMIT),declLen=allocate(4),idptr=allocate(8);
      const resp=allocate(maxResponseBytes),stdout=allocate(stdoutCapacity),stderr=allocate(stderrCapacity),outLen=allocate(4),errLen=allocate(4);
      put(req,request);view().setBigUint64(hptr,0n,true);
      let start;
      if(input===undefined)start=guest(()=>e.wood_cli_browser_remote_start(req,request.length,hptr));
      else {
        const inptr=allocate(input.byteLength);put(inptr,input);
        start=guest(()=>e.wood_cli_browser_remote_start_with_stdin(req,request.length,inptr,input.byteLength,hptr));
      }
      if(start!==0)return abiError(start);
      handle=view().getBigUint64(hptr,true);
      if(handle===0n)throw new Error('Guest returned invalid handle');
      const issued=new Set();
      for(;;){
        assertActive(abort.signal);
        view().setUint32(declLen,0,true);view().setBigUint64(idptr,0n,true);
        const next=guest(()=>e.wood_cli_browser_remote_next(handle,decl,REMOTE_LIMIT,declLen,idptr));
        const n=view().getUint32(declLen,true),id=view().getBigUint64(idptr,true);
        if(next===1){if(n!==0||id!==0n)throw new Error('Invalid terminal declaration');break;}
        if(next!==0)return abiError(next);
        if(n===0||n>REMOTE_LIMIT||id!==BigInt(issued.size+1)||issued.has(id)||issued.size>=2)throw new Error('Invalid or repeated guest request');
        issued.add(id); // a request id is never retried, including a failed POST
        let declaration;
        try{declaration=parseDeclaration(get(decl,n),approved,authorization);}
        catch(error){if(error instanceof TransportFailure)return {abiError:error.code};throw error;}
        let reply;
        try{reply=await fetchOne(fetchImpl,declaration,abort.signal,maxResponseBytes);}
        catch(error){
          assertActive(abort.signal);
          transportError=error instanceof TransportFailure?error.code:'fetch-failed';
          // Status zero is explicit transport failure, not a fabricated HTTP
          // response. The guest terminates through its ordinary CLI failure.
          reply={status:0,bytes:new Uint8Array()};
        }
        assertActive(abort.signal);
        put(resp,reply.bytes);
        const resume=guest(()=>e.wood_cli_browser_remote_resume(handle,id,reply.status,resp,reply.bytes.length));
        if(resume!==0)return abiError(resume);
      }
      view().setUint32(outLen,0,true);view().setUint32(errLen,0,true);
      const exitCode=guest(()=>e.wood_cli_browser_remote_finish(handle,stdout,stdoutCapacity,stderr,stderrCapacity,outLen,errLen));
      if(exitCode<0)return abiError(exitCode);
      const nout=view().getUint32(outLen,true),nerr=view().getUint32(errLen,true);
      if((exitCode!==0&&exitCode!==1&&exitCode!==2)||nout>stdoutCapacity||nerr>stderrCapacity)throw new Error('Invalid guest result');
      finished=true;
      const result={exitCode,stdout:get(stdout,nout),stderr:get(stderr,nerr)};
      if(transportError!==undefined)result.transportError=transportError;
      return result;
    }catch(error){if(abort.signal.aborted)return {abiError:abort.cause()};throw error;}
    finally{
      abort.close();
      if(e&&!trapped){
        try{
          if(handle!==undefined&&handle!==0n){
            if(!finished)guest(()=>e.wood_cli_browser_remote_cancel(handle));
            const closed=guest(()=>e.wood_cli_browser_remote_close(handle));
            if(closed!==0)throw new Error('Unable to close guest remote session');
          }
          for(const [ptr,n] of allocations.reverse())guest(()=>e.blood_free(ptr,n));
        }catch(error){trapped=true;throw error;}
      }
    }
  }};
}
