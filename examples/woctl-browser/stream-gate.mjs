import {loadWoodCliStream,STREAM_CHUNK_BYTES} from './stream-host.mjs';
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const check=(ok,message)=>{if(!ok)throw new Error(message);};
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function verifyStreamGate(wasm){
  const cli=await loadWoodCliStream(wasm);
  const A=Uint8Array.from({length:STREAM_CHUNK_BYTES},(_,i)=>(i*17)%256),B=new Uint8Array([0,255,128,10,13,240,159,154,128]);
  const inputs=[deferred(),deferred(),deferred()],pullStarted=inputs.map(()=>deferred());
  const consumerGate=deferred(),aSeen=deferred(),bSeen=deferred();
  let pulls=0,outputs=[],firstChunk;
  const source=new ReadableStream({pull(controller){const i=pulls++;check(i<3,'Unexpected source pull');pullStarted[i].resolve();return inputs[i].promise.then(()=>{if(i===2)controller.close();else controller.enqueue(i===0?A:B);});}},{highWaterMark:0});
  const running=cli.run(['cat'],{stdin:source,async onStdout(bytes){outputs.push(bytes);if(outputs.length===1){firstChunk=bytes;aSeen.resolve();await consumerGate.promise;}else if(outputs.length===2)bSeen.resolve();else throw new Error('Unexpected output chunk');}});
  await pullStarted[0].promise;inputs[0].resolve();await aSeen.promise;
  // Neither B nor EOF has been released: actual binary A is already observed.
  check(same(firstChunk,A),'A not observed before B/EOF');await tick();await tick();
  check(pulls===1&&outputs.length===1,'Host prefetched while consumer stalled');
  consumerGate.resolve();await pullStarted[1].promise;inputs[1].resolve();await bSeen.promise;await pullStarted[2].promise;
  check(outputs.length===2&&same(outputs[1],B)&&same(firstChunk,A),'B or owned A copy invalid');
  inputs[2].resolve();const result=await running;check(result.exitCode===0&&pulls===3,'Missing terminal EOF');
  // Abort after input requested but before input delivered; source cleanup remains unresolved.
  const waiting=deferred(),late=deferred(),cleanup=deferred();let cancelCalls=0,staleOutput=0;
  const stalled=new ReadableStream({pull(controller){waiting.resolve();return late.promise.then(()=>{try{controller.enqueue(B);}catch{/* closed stream */}});},cancel(){cancelCalls++;return cleanup.promise;}},{highWaterMark:0});
  const abort=new AbortController(),cancelled=cli.run(['cat'],{stdin:stalled,signal:abort.signal,onStdout(){staleOutput++;}});
  await waiting.promise;abort.abort();check((await cancelled).abiError==='cancelled','Awaiting input did not cancel');check(cancelCalls===1,'Aborted source was not notified');
  let freshOut=[];const fresh=new ReadableStream({start(controller){controller.enqueue(B);controller.close();}});
  check((await cli.run(['cat'],{stdin:fresh,onStdout(bytes){freshOut.push(bytes);}})).exitCode===0,'Fresh invocation failed');
  late.resolve();cleanup.resolve();await tick();check(staleOutput===0&&freshOut.length===1&&same(freshOut[0],B),'Late input escaped cancelled invocation');
  // Cancellation during pending output cannot retract A, but must stop later I/O.
  let blockedPulls=0,blockedOutputs=0;const sinkStarted=deferred(),sinkLate=deferred();
  const held=new ReadableStream({pull(controller){blockedPulls++;controller.enqueue(B);}},{highWaterMark:0});
  const abortSink=new AbortController(),blocked=cli.run(['cat'],{stdin:held,signal:abortSink.signal,async onStdout(){blockedOutputs++;sinkStarted.resolve();await sinkLate.promise;}});
  await sinkStarted.promise;abortSink.abort();check((await blocked).abiError==='cancelled','Pending sink cancellation failed');sinkLate.resolve();await tick();check(blockedPulls===1&&blockedOutputs===1,'Read/output continued after sink cancelled');
  let unsupportedPulls=0;const unused=new ReadableStream({pull(controller){unsupportedPulls++;controller.close();}},{highWaterMark:0});
  check((await cli.run(['retry-delay','3'],{stdin:unused,onStdout(){throw new Error('Unexpected output');}})).abiError==='unsupported-command'&&unsupportedPulls===0,'Guest unsupported-command boundary failed');
  for(const size of [0,STREAM_CHUNK_BYTES+1]){const invalid=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(size));controller.close();}});let rejected=false;try{await cli.run(['cat'],{stdin:invalid,onStdout(){throw new Error('Unexpected output');}});}catch(e){rejected=e instanceof RangeError;}check(rejected,'Malformed source chunk was not rejected');}
  return {preEofA:A.length,consumerStalledPulls:1,sourcePulls:pulls,outputChunks:outputs.length,cancelledSourceCalls:cancelCalls,staleOutput,blockedPulls,blockedOutputs,freshOutputBytes:freshOut[0].length};
}
