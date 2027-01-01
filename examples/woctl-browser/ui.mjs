import {loadWoodCli} from './host.mjs';
import {createBrowserConfigStore} from './config-store.mjs';
import {loadWoodCliRemote} from './remote-host.mjs';
import {loadWoodCliStream,STREAM_CHUNK_BYTES} from './stream-host.mjs';

const encoder=new TextEncoder();
const UI_LIMIT=1<<20;
const fieldText=value=>typeof value==='string'?value:'';
function parseEnvelope(text,label){
  if(typeof text!=='string'||text.length>UI_LIMIT)throw new TypeError('Invalid or oversized '+label+' JSON');
  try{return JSON.parse(text);}catch{throw new TypeError('Invalid '+label+' JSON');}
}

// This is a template editor, not a CLI parser. Blood still validates the
// selected context, service, method, option syntax and JSON payload.
export function fixtureProfile(endpoint,service){
  if(!endpoint.trim()||!service.trim())throw new TypeError('Enter an explicit loopback endpoint and service');
  return {current_context:'remote',defaults:[],profiles:[{name:'local',entries:[]},{name:'remote',entries:[
    {key:'backend',value:'remote'},{key:'remote_url',value:endpoint.trim()},{key:'remote_service',value:service.trim()},
  ]}]};
}

function stdinBytes(text){
  if(typeof text!=='string'||!text.isWellFormed()||text.length>UI_LIMIT)throw new TypeError('Invalid or oversized stdin');
  const bytes=encoder.encode(text);
  if(bytes.length>UI_LIMIT)throw new RangeError('Demo stdin exceeds 1 MiB');
  return bytes;
}
function textInputStream(bytes){
  let offset=0;
  return new ReadableStream({pull(controller){
    if(offset===bytes.length){controller.close();return;}
    const end=Math.min(offset+STREAM_CHUNK_BYTES,bytes.length);
    controller.enqueue(bytes.subarray(offset,end));offset=end;
  }},{highWaterMark:0});
}

// Shared UI dispatch path; all command/operation semantics stay in the
// existing compiled Blood hosts. A caller explicitly chooses the transport;
// never infer it from argv, config or a stored profile and never fall back.
export async function invokeWoctlUI(options,{loadRemote=loadWoodCliRemote,loadStream=loadWoodCliStream}={}){
  const {mode,module,local,argvJSON,envJSON,configJSON='',stdin='',endpoint='',configStore,signal,onStdout}=options;
  if(signal?.aborted)return {abiError:'cancelled'};
  const argv=parseEnvelope(argvJSON,'argv'),env=parseEnvelope(envJSON,'env');
  if(mode==='remote'){
    if(configJSON.trim()==='')return {abiError:'config-required'};
    // The independently supplied endpoint is checked by the actual remote
    // host. Never send stdin, credentials or a persistence adapter here.
    const remote=await loadRemote(module,{endpoint:endpoint.trim()});
    if(signal?.aborted)return {abiError:'cancelled'};
    return remote.run(argv,{env,config:configJSON,signal});
  }
  if(mode==='stream'){
    const input=textInputStream(stdinBytes(stdin));
    const stream=await loadStream(module);
    if(signal?.aborted)return {abiError:'cancelled'};
    return stream.run(argv,{env,stdin:input,signal,onStdout});
  }
  if(mode!=='local')throw new TypeError('Unknown execution mode');
  return local.run(argv,{env,config:configJSON.trim()===''?undefined:configJSON,configStore,stdin:stdinBytes(stdin),signal});
}

export function mountWoctlUI(doc){
  const el=id=>doc.getElementById(id);
  let module,local,active,loadGeneration=0;
  function status(text){el('status').textContent=text;}
  function clearOutput(){el('stdout').textContent='';el('stderr').textContent='';}
  function current(run){return active===run&&run.generation===loadGeneration;}
  function controls(){
    const mode=el('mode').value,running=active!==undefined;
    const remote=mode==='remote',stream=mode==='stream';
    el('remote-settings').hidden=!remote;el('remote-settings').disabled=!remote||running;
    el('profile-settings').hidden=stream;el('profile-settings').disabled=stream||running;
    el('persist-setting').hidden=mode!=='local';el('persist').disabled=mode!=='local'||running;
    el('stdin-setting').hidden=remote;el('stdin').disabled=remote||running;
    el('stream-settings').hidden=!stream;el('stream-settings').disabled=!stream||running;
    el('mode').disabled=running;
    el('argv').disabled=running;el('env').disabled=running;
    el('run').disabled=!module||!local||running;
    el('cancel').disabled=!running||active.mode==='local';
    el('cancel').hidden=!running||active.mode==='local';
  }
  el('mode').addEventListener('change',()=>controls());
  el('use-origin').addEventListener('click',()=>{
    // Merely copies the current explicit fixture origin; never fetches.
    const origin=doc.location?.origin??'';
    if(/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin))el('endpoint').value=origin;
    else status('Open a literal loopback fixture with an explicit port');
  });
  el('make-profile').addEventListener('click',()=>{
    try{el('config').value=JSON.stringify(fixtureProfile(el('endpoint').value,el('service').value),null,2);}
    catch(error){status(error.message);}
  });
  el('prepare-describe').addEventListener('click',()=>{
    el('argv').value=JSON.stringify(['service','describe',el('service').value.trim()]);
  });
  el('prepare-call').addEventListener('click',()=>{
    el('argv').value=JSON.stringify(['service','call',el('service').value.trim(),el('method').value.trim(),'--input',el('remote-input').value]);
  });
  el('prepare-cat').addEventListener('click',()=>{el('argv').value=JSON.stringify(['cat']);});
  el('cancel').addEventListener('click',()=>{
    if(!active||active.mode==='local')return;
    active.controller.abort();status('Cancelling…');el('cancel').disabled=true;
  });
  el('wasm').addEventListener('change',async()=>{
    // Replacing the selected module retires pending async results.
    active?.controller.abort();active=undefined;
    module=undefined;local=undefined;const generation=++loadGeneration;
    clearOutput();controls();
    const selected=el('wasm').files[0];if(!selected){status('');return;}
    status('Loading…');
    try{
      const compiled=await WebAssembly.compile(await selected.arrayBuffer());
      const loaded=await loadWoodCli(compiled);
      if(generation!==loadGeneration)return;
      module=compiled;local=loaded;status('Loaded');
    }catch(error){if(generation===loadGeneration)status(String(error));}
    finally{if(generation===loadGeneration)controls();}
  });

  el('form').addEventListener('submit',async event=>{
    event.preventDefault();
    if(!module||!local||active)return;
    const run={mode:el('mode').value,controller:new AbortController(),generation:loadGeneration};
    active=run;clearOutput();status('Running…');controls();
    const decoder=new TextDecoder();let outputBytes=0;
    const append=text=>{if(text)el('stdout').append(doc.createTextNode(text));};
    try{
      // Access browser storage only for an explicitly opted-in local
      // invocation. Remote and stream hosts have no persistence boundary.
      const configStore=run.mode==='local'&&el('persist').checked?createBrowserConfigStore(doc.defaultView.localStorage):undefined;
      const result=await invokeWoctlUI({mode:run.mode,module,local,argvJSON:el('argv').value,envJSON:el('env').value,
        configJSON:fieldText(el('config').value),stdin:fieldText(el('stdin').value),endpoint:fieldText(el('endpoint').value),configStore,
        signal:run.controller.signal,onStdout:bytes=>{
          if(!current(run)||run.controller.signal.aborted)return;
          outputBytes+=bytes.length;if(outputBytes>UI_LIMIT)throw new RangeError('Demo stdout exceeds 1 MiB');
          append(decoder.decode(bytes,{stream:true}));
        }});
      if(!current(run))return;
      if(run.controller.signal.aborted){status('cancelled');return;}
      if(result.abiError){status(result.abiError);return;}
      if(run.mode==='local'&&result.configUpdate)el('config').value=JSON.stringify(result.configUpdate,null,2);
      if(run.mode==='stream')append(decoder.decode());else if(result.stdout)append(decoder.decode(result.stdout));
      if(result.stderr)el('stderr').textContent=new TextDecoder().decode(result.stderr);
      status('Exit '+result.exitCode+(result.transportError?' ('+result.transportError+')':''));
    }catch(error){if(current(run))status(run.controller.signal.aborted?'cancelled':String(error));}
    finally{if(current(run)){active=undefined;controls();}}
  });
  controls();
}
