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
export async function loadPegQuery(wasm){
  const module=wasm instanceof WebAssembly.Module?wasm:await WebAssembly.compile(wasm);
  if(WebAssembly.Module.imports(module).length!==0)throw new TypeError("PEG query requires a freestanding module without imports");
  const {exports:e}=await WebAssembly.instantiate(module,{});
  if(!(e.memory instanceof WebAssembly.Memory)||typeof e.blood_alloc!=="function"||
     typeof e.blood_free!=="function"||typeof e.wood_peg_query_run!=="function"||
     typeof e.wood_peg_query_abi_version!=="function")throw new TypeError("Unexpected PEG query ABI");
  e.__wasm_call_ctors?.();
  if(e.wood_peg_query_abi_version()!==ABI_VERSION)throw new TypeError("Unsupported PEG query ABI version");
  let dead=false;
  const counters={queries:0,allocations:0,frees:0,liveAllocations:0,inputBytes:0,outputBytes:0};
  function query(input,{start,limits={},outputCapacity=4096}={}){
    if(dead)throw new Error("Discarded PEG query instance after trap or ABI corruption");
    const text=sourceUnits(input,MAX_INPUT_UNITS,"input");
    const hasStart=start===undefined?0:1;
    const name=hasStart?sourceUnits(start,MAX_START_UNITS,"start"):"";
    const steps=uint(limits.maxSteps??1000000,0xffffffff,"maxSteps");
    const depth=uint(limits.maxDepth??256,0xffffffff,"maxDepth");
    const maxInput=uint(limits.maxInputUnits??MAX_INPUT_UNITS,0xffffffff,"maxInputUnits");
    uint(outputCapacity,MAX_OUTPUT_BYTES,"outputCapacity");
    const allocations=[];
    function allocate(length){
      const n=Math.max(1,length);
      const pointer=e.blood_alloc(n,16)>>>0;
      if(!pointer)throw new Error("WASM allocation failed");
      allocations.push([pointer,n]);counters.allocations++;counters.liveAllocations++;
      return pointer;
    }
    function putUnits(pointer,value){
      // Refresh after allocations; explicit LE preserves lone UTF16 units.
      const view=new DataView(e.memory.buffer,pointer,value.length*2);
      for(let i=0;i<value.length;i++)view.setUint16(i*2,typeof value==="string"?value.charCodeAt(i):value[i],true);
    }
    try{
      const inputPointer=allocate(text.length*2);
      const startPointer=allocate(name.length*2);
      const outputPointer=allocate(outputCapacity);
      const lengthPointer=allocate(4);
      putUnits(inputPointer,text);
      putUnits(startPointer,name);
      new DataView(e.memory.buffer).setUint32(lengthPointer,0,true);
      counters.queries++;counters.inputBytes+=text.length*2+name.length*2;
      const status=e.wood_peg_query_run(inputPointer,text.length*2,startPointer,name.length*2,
         hasStart,steps,depth,maxInput,outputPointer,outputCapacity,lengthPointer);
      const length=new DataView(e.memory.buffer).getUint32(lengthPointer,true);
      if(status===-1||status===-2){
        if(length!==0)throw new Error("Negative PEG query ABI status carried partial output");
        return {abiError:status===-1?"invalid-request":"output-limit"};
      }
      if(status!==0||length===0||length>outputCapacity)throw new Error("Invalid PEG query ABI status or length");
      // Copy before free, and never return guest-owned memory views.
      const bytes=new Uint8Array(e.memory.buffer,outputPointer,length).slice();
      counters.outputBytes+=length;
      const result=JSON.parse(decoder.decode(bytes));
      if(!result||!["accepted","rejected","error"].includes(result.kind)||
         (result.kind==="accepted"&&(!result.value||typeof result.value.kind!=="string"))||
         (result.kind==="error"&&typeof result.error!=="string"))throw new Error("Invalid PEG result envelope");
      return result;
    }catch(error){
      dead=true;
      throw error;
    }finally{
      // Blood framed exports cannot safely reenter after a trap.
      // Retire that whole instance; normal/typed/negative status frees all.
      if(!dead){
        try{
          for(const [pointer,n] of allocations.reverse()){
            e.blood_free(pointer,n);counters.frees++;counters.liveAllocations--;
          }
        }catch(error){dead=true;throw error;}
      }
    }
  }
  return {query,stats(){return {...counters,discarded:dead,memoryBytes:e.memory.buffer.byteLength}}};
}
