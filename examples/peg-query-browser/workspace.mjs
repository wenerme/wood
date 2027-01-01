// Freestanding WebAssembly bridge. No host parser or grammar interpretation.
const ABI_VERSION=1;
const MAX_INPUT_UNITS=1048576;
const MAX_START_UNITS=4096;
const MAX_OUTPUT_BYTES=1048576;
const decoder=new TextDecoder("utf-8",{fatal:true});
function uint(value,max,name){
  if(!Number.isSafeInteger(value)||value<0||value>max)throw new RangeError(name+" out of range");
  return value;
}
function sourceUnits(value,max,name){
  if(typeof value!=="string"&&!(value instanceof Uint16Array))throw new TypeError(name+" must be string or Uint16Array");
  uint(value.length,max,name+" length");
  return value;
}
export async function loadPegQueryWorkspace(wasm,{inputUnits=65536,startUnits=4096,outputBytes=4096}={}){
  uint(inputUnits,MAX_INPUT_UNITS,"inputUnits");
  uint(startUnits,MAX_START_UNITS,"startUnits");
  uint(outputBytes,MAX_OUTPUT_BYTES,"outputBytes");
  const module=wasm instanceof WebAssembly.Module?wasm:await WebAssembly.compile(wasm);
  if(WebAssembly.Module.imports(module).length!==0)throw new TypeError("PEG query requires a freestanding module without imports");
  const {exports:e}=await WebAssembly.instantiate(module,{});
  if(!(e.memory instanceof WebAssembly.Memory)||typeof e.blood_alloc!=="function"||
     typeof e.blood_free!=="function"||typeof e.wood_peg_query_run!=="function"||
     typeof e.wood_peg_query_abi_version!=="function")throw new TypeError("Unexpected PEG query ABI");
  e.__wasm_call_ctors?.();
  if(e.wood_peg_query_abi_version()!==ABI_VERSION)throw new TypeError("Unsupported PEG query ABI version");
  // One explicit owner and fixed capacity; a larger query fails without
  // execution. Reopen with a larger bound; no automatic resize or replay.
  let state="open";
  const allocations=[];
  const counters={queries:0,allocations:0,frees:0,liveAllocations:0,inputBytes:0,outputBytes:0,reservedBytes:0};
  function allocate(length){
    const n=Math.max(1,length);
    const pointer=e.blood_alloc(n,16)>>>0;
    if(!pointer)throw new Error("WASM allocation failed");
    allocations.push([pointer,n]);counters.allocations++;counters.liveAllocations++;
    counters.reservedBytes+=n;
    return pointer;
  }
  function freeAll(){
    for(let i=allocations.length-1;i>=0;i--){
      const [pointer,n]=allocations[i];
      e.blood_free(pointer,n);allocations.pop();counters.frees++;counters.liveAllocations--;
      counters.reservedBytes-=n;
    }
  }
  let inputPointer,startPointer,outputPointer,lengthPointer;
  try{
    inputPointer=allocate(inputUnits*2);
    startPointer=allocate(startUnits*2);
    outputPointer=allocate(outputBytes);
    lengthPointer=allocate(4);
  }catch(error){
    // Retire this private instance if an allocation traps. No guest reentry.
    state="discarded";
    throw error;
  }
  function putUnits(pointer,value){
    const view=new DataView(e.memory.buffer,pointer,value.length*2);
    for(let i=0;i<value.length;i++)view.setUint16(i*2,typeof value==="string"?value.charCodeAt(i):value[i],true);
  }
  function query(input,{start,limits={},outputCapacity=Math.min(4096,outputBytes)}={}){
    if(state!=="open")throw new Error("PEG workspace "+state);
    state="busy";
    try {
    const text=sourceUnits(input,inputUnits,"input");
    const hasStart=start===undefined?0:1;
    const name=hasStart?sourceUnits(start,startUnits,"start"):"";
    const steps=uint(limits.maxSteps??1000000,0xffffffff,"maxSteps");
    const depth=uint(limits.maxDepth??256,0xffffffff,"maxDepth");
    const maxInput=uint(limits.maxInputUnits??MAX_INPUT_UNITS,0xffffffff,"maxInputUnits");
    uint(outputCapacity,outputBytes,"outputCapacity");
    try{
      putUnits(inputPointer,text);
      putUnits(startPointer,name);
      new DataView(e.memory.buffer).setUint32(lengthPointer,0,true);
      counters.queries++;counters.inputBytes+=text.length*2+name.length*2;
      const status=e.wood_peg_query_run(inputPointer,text.length*2,startPointer,name.length*2,
         hasStart,steps,depth,maxInput,outputPointer,outputCapacity,lengthPointer);
      // The guest's own allocations may grow memory. No view survives a call.
      const length=new DataView(e.memory.buffer).getUint32(lengthPointer,true);
      if(status===-1||status===-2){
        if(length!==0)throw new Error("Negative PEG query ABI status carried partial output");
        return {abiError:status===-1?"invalid-request":"output-limit"};
      }
      if(status!==0||length===0||length>outputCapacity)throw new Error("Invalid PEG query ABI status or length");
      const bytes=new Uint8Array(e.memory.buffer,outputPointer,length).slice();
      counters.outputBytes+=length;
      const result=JSON.parse(decoder.decode(bytes));
      if(!result||!["accepted","rejected","error"].includes(result.kind)||
         (result.kind==="accepted"&&(!result.value||typeof result.value.kind!=="string"))||
         (result.kind==="error"&&typeof result.error!=="string"))throw new Error("Invalid PEG result envelope");
      return result;
    }catch(error){state="discarded";throw error;}
    } finally { if(state==="busy")state="open"; }
  }
  function close(){
    if(state==="busy")throw new Error("PEG workspace busy");
    if(state!=="open")return;
    try{freeAll();state="closed";}catch(error){state="discarded";throw error;}
  }
  return {query,close,stats(){return {...counters,state,memoryBytes:e.memory.buffer.byteLength}}};
}
