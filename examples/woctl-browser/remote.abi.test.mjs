import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';

const file=process.argv[2]??new URL('../../target/woctl-browser.wasm',import.meta.url);
const module=await WebAssembly.compile(await readFile(file));
const encoder=new TextEncoder(), decoder=new TextDecoder('utf-8',{fatal:true});
const config={current_context:'remote',defaults:[],profiles:[{name:'remote',entries:[
  {key:'backend',value:'remote'},{key:'remote_url',value:'http://127.0.0.1:43210'},{key:'remote_service',value:'fixture'},
]}]};
async function fixture(){
  const {exports:e}=await WebAssembly.instantiate(module,{});e.__wasm_call_ctors?.();
  const allocations=[];const alloc=n=>{const ptr=e.blood_alloc(n,16)>>>0;assert.notEqual(ptr,0);allocations.push([ptr,n]);return ptr;};
  const view=()=>new DataView(e.memory.buffer);
  const put=(ptr,bytes)=>new Uint8Array(e.memory.buffer,ptr,bytes.length).set(bytes);
  const read=(ptr,len)=>decoder.decode(new Uint8Array(e.memory.buffer,ptr,len));
  const req=alloc(65536),out=alloc(65536),resp=alloc(65536),stderr=alloc(4096),len=alloc(4),errlen=alloc(4),id=alloc(8),handlePtr=alloc(8);
  return {
    start(argv,stdin){
      const bytes=encoder.encode(JSON.stringify({argv,env:{},config_json:JSON.stringify(config)}));put(req,bytes);view().setBigUint64(handlePtr,0n,true);
      let code;
      if(stdin===undefined)code=e.wood_cli_browser_remote_start(req,bytes.length,handlePtr);
      else {
        assert.ok(stdin.length<=65536);put(resp,stdin);
        code=e.wood_cli_browser_remote_start_with_stdin(req,bytes.length,resp,stdin.length,handlePtr);
      }
      return {code,h:view().getBigUint64(handlePtr,true)};
    },
    next(h,cap=65536){
      view().setUint32(len,0xffffffff,true);view().setBigUint64(id,123n,true);
      const code=e.wood_cli_browser_remote_next(h,out,cap,len,id);
      const n=view().getUint32(len,true),rid=view().getBigUint64(id,true);
      assert.ok(n<=cap);
      return {code,n,id:rid,body:read(out,n)};
    },
    resume(h,rid,status,body=''){
      const bytes=encoder.encode(body);put(resp,bytes);
      return e.wood_cli_browser_remote_resume(h,rid,status,resp,bytes.length);
    },
    finish(h,outCap=65536,errCap=4096){
      view().setUint32(len,0xffffffff,true);view().setUint32(errlen,0xffffffff,true);
      const code=e.wood_cli_browser_remote_finish(h,out,outCap,stderr,errCap,len,errlen);
      const n=view().getUint32(len,true),err=view().getUint32(errlen,true);
      assert.ok(n<=outCap&&err<=errCap);
      return {code,n,err,stdout:read(out,n),stderr:read(stderr,err)};
    },
    cancel:h=>e.wood_cli_browser_remote_cancel(h),
    close:h=>e.wood_cli_browser_remote_close(h),
    free(){for(const [ptr,n] of allocations.reverse())e.blood_free(ptr,n);}
  };
}
const call=input=>['service','call','fixture','dynamic','--input',input];

test('raw ABI request is emitted once, wrong/stale ids rejected and result consumed once',async()=>{
  const f=await fixture();
  try{
    const {code,h}=f.start(call('{}'));assert.equal(code,0);assert.notEqual(h,0n);
    assert.deepEqual(f.next(h,1),{code:-2,n:0,id:0n,body:''});
    const declared=f.next(h);assert.equal(declared.code,0);assert.equal(declared.id,1n);
    const request=JSON.parse(declared.body);assert.equal(request.method,'POST');assert.equal(request.url,'http://127.0.0.1:43210/service/fixture/call');
    assert.deepEqual(f.next(h),{code:-5,n:0,id:0n,body:''});
    assert.equal(f.resume(h,2n,200,'{"wrong":true}'),-5);
    assert.equal(f.resume(h,1n,200,'{"ok":true}'),0);
    assert.equal(f.resume(h,1n,200,'{"duplicate":true}'),-5);
    assert.deepEqual(f.next(h),{code:1,n:0,id:0n,body:''});
    assert.deepEqual(f.finish(h,1),{code:-2,n:0,err:0,stdout:'',stderr:''});
    const done=f.finish(h);assert.equal(done.code,0);assert.equal(done.stdout,'{"ok":true}\n');assert.equal(done.stderr,'');
    assert.equal(f.finish(h).code,-5);
    assert.equal(f.close(h),0);assert.equal(f.close(h),-5);assert.equal(f.next(h).code,-5);
  }finally{f.free();}
});

test('raw gated GET and POST use distinct request ids; late GET cannot replace POST',async()=>{
  const f=await fixture();
  try{
    const {h,code}=f.start(call('{"dryRun":true}'));assert.equal(code,0);
    const get=f.next(h);assert.equal(get.id,1n);assert.equal(JSON.parse(get.body).method,'GET');
    const schema='{"tools":{"dynamic":{"inputSchema":{"type":"object"},"annotations":{"supportsDryRun":true}}}}';
    assert.equal(f.resume(h,1n,200,schema),0);
    const post=f.next(h);assert.equal(post.id,2n);assert.equal(JSON.parse(post.body).method,'POST');
    assert.equal(f.resume(h,1n,200,'{"late":true}'),-5);
    assert.equal(f.resume(h,2n,204),0);
    assert.equal(f.next(h).code,1);assert.equal(f.finish(h).stdout,'null\n');assert.equal(f.close(h),0);
  }finally{f.free();}
});

test('raw ABI cancellation retires an awaiting request and rejects late responses',async()=>{
  const f=await fixture();
  try{
    const {h,code}=f.start(call('{}'));assert.equal(code,0);const request=f.next(h);assert.equal(request.id,1n);
    assert.equal(f.cancel(h),0);
    assert.equal(f.resume(h,request.id,200,'{"late":true}'),-6);
    assert.equal(f.next(h).code,-6);assert.equal(f.finish(h).code,-6);
    assert.equal(f.close(h),0);
    assert.equal(f.resume(h,request.id,200,'{"later":true}'),-5);
  }finally{f.free();}
});


test('additive remote stdin raw ABI leaves legacy start intact and rejects invalid input with zero handle',async()=>{
  const f=await fixture();
  try{
    assert.deepEqual(f.start(call('-')),{code:-4,h:0n});
    assert.deepEqual(f.start(call('-'),new Uint8Array([255])),{code:-4,h:0n});
    const {h,code}=f.start(call('-'),encoder.encode('{"n":9007199254740993}'));
    assert.equal(code,0);assert.notEqual(h,0n);
    const declaration=JSON.parse(f.next(h).body);
    assert.equal(declaration.body,'{"toolName":"dynamic","input":{"n":9007199254740993}}');
    assert.equal(f.resume(h,1n,200,'{"ok":true}'),0);
    assert.equal(f.next(h).code,1);assert.equal(f.finish(h).stdout,'{"ok":true}\n');
    assert.equal(f.close(h),0);
  }finally{f.free();}
});

test('filtered remote description retains its presentation state through one GET and output budget retry',async()=>{
  const f=await fixture();
  try{
    const {h,code}=f.start(['service','describe','fixture','--method','dynamic','--schema','output']);
    assert.equal(code,0);assert.notEqual(h,0n);
    const declaration=JSON.parse(f.next(h).body);assert.equal(declaration.method,'GET');assert.equal(declaration.body,null);
    const wire='{"tools":{"dynamic":{"inputSchema":{},"outputSchema":{"maximum":9007199254740993}},"other":{"inputSchema":{}}}}';
    assert.equal(f.resume(h,1n,200,wire),0);assert.equal(f.next(h).code,1);
    assert.equal(f.finish(h,1).code,-2);
    const done=f.finish(h);assert.equal(done.code,0);assert.equal(done.stdout,'{"maximum":9007199254740993}\n');assert.equal(done.stderr,'');
    assert.equal(f.next(h).code,-5);assert.equal(f.close(h),0);
  }finally{f.free();}
});
