import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {loadWoodCli} from './host.mjs';
const file = process.argv[2] ?? new URL('../../target/woctl-browser.wasm', import.meta.url);
const native = process.env.WOCTL_NATIVE ?? new URL('../../target/woctl', import.meta.url).pathname;
const bytes = await readFile(file);
const module = await WebAssembly.compile(bytes);
const text = data => new TextDecoder('utf-8', {fatal: true}).decode(data);

test('native and freestanding WebAssembly execute the same Blood command definitions and code', async () => {
  assert.deepEqual(WebAssembly.Module.imports(module), []);
  const cli = await loadWoodCli(module);
  const cases = [
    ['--help'], ['--version'], ['search','portable','--service','missing'],
    ['search','portable'], ['search','portable','--service','missing','--limit','0'],  ['context','list'], ['context','current'], ['service','list'], ['service','list','--details'],
    ['service','get','retry'], ['service','get','retry','--key'], ['service','get','missing'], ['service','get',''],
    ['service','list','--query','RETRY'], ['service','list','--query','missing','--details'],
    ['service','list','--type','builtin.retry','--query','POLICY'],
    ['service','list','--type','builtin.retry','--query','missing'],
    ['service','list','--type','builtin.retry'], ['service','list','--type','unknown','--details'],
    ['service','list','--type',''],
    ['service','type','list'], ['service','type','list','--query','RETRY'], ['service','type','list','--query','missing'],
    ['service','type','info','builtin.retry'],
    ['service','type','info','builtin.retry','--schema'],
    ['service','type','validate-config','builtin.retry'],
    ['service','type','validate-config','builtin.retry','--input','{"initial_ms":10,"maximum_ms":25}'],
    ['service','type','validate-config','builtin.retry','--input','{"initial_ms":0,"maximum_ms":25}'],
    ['service','type','validate-config','missing'],
    ['service','type','info','builtin.retry','--methods'],
    ['service','type','validate','builtin.retry','delay','--input','{"attempt":3}'],
    ['service','type','validate','builtin.retry','delay','--input','{"attempt":-1}'],
    ['service','type','validate','builtin.retry','delay','--output','{"delay_ms":0}'],
    ['service','type','validate','builtin.retry','delay','--input','{}','--output','{}'],
    ['service','type','validate','builtin.retry','missing'],
    ['service','type','method','builtin.retry','delay'],
    ['service','type','method','builtin.retry','delay','--schema','input'],
    ['service','type','method','builtin.retry','delay','--schema','output'],
    ['service','type','method','builtin.retry','missing'],
    ['service','type','method','builtin.retry','delay','--schema','unknown'],
    ['service','type','info','builtin.retry','--methods','--schema'],
    ['service','type','info','unknown'],
    ['service','describe','retry'], ['service','describe','retry','--method','delay'],
    ['service','describe','retry','--operations'],
    ['service','describe','retry','--operations','--read-only'], ['service','describe','retry','--read-only'],
    ['service','describe','retry','--metadata'],
    ['service','describe','retry','--wode-tools'],
    ['service','describe','retry','--wode-tools','--metadata'],
    ['service','describe','retry','--metadata','--operations'],
    ['service','describe','retry','--operations','--method','delay'],
    ['service','describe','retry','--operations','--schema','input'],
    ['service','describe','retry','--method','delay','--schema','input'], ['service','describe','retry','--method','delay','--schema','output'],
    ['service','describe','retry','--method','missing'], ['service','describe','retry','--schema','input'], ['service','call','retry','delay','--input','{"attempt":3}'],
    ['service','validate','retry','delay','--input','{"attempt":3}'],
    ['service','validate','retry','delay','--output','{"delay_ms":0}'],
    ['service','validate','retry','delay','--output','{"attempt":3}'],
    ['service','validate','retry','delay','--input','{}','--output','{}'],
    ['service','validate','retry','delay','--output','{'],
    ['service','validate','retry','delay','--input','{"attempt":-1}'],
    ['service','validate','retry','delay'], ['service','validate','retry','missing'],
    ['service','validate','retry','delay','--input','{'],
    ['service','validate','retry','delay','--input','{"nested":{"a":0,"a":1}}'],
    ['retry-delay','100'], ['retry-delay','invalid'], ['service','call','missing','method'],
    ['--context','unknown','retry-delay','0'], ['env','WOOD_SAMPLE'], ['cat'],
  ];
  const input = new Uint8Array([0,255,128,13,10]);
  const env = {WOOD_SAMPLE:'空 白'};
  for (const args of cases) {
    const guest = cli.run(args, {stdin:input,env});
    const process = spawnSync(native, args, {input: args[0] === "cat" ? input : undefined, env});
    assert.equal(process.error, undefined);
    assert.equal(guest.exitCode, process.status, args.join(' '));
    assert.deepEqual(guest.stdout, new Uint8Array(process.stdout),args.join(' '));
    assert.deepEqual(guest.stderr, new Uint8Array(process.stderr),args.join(' '));
  }
  const getInstance=cli.run(['service','get','retry'],{env});
  assert.equal(getInstance.exitCode,0);
  assert.deepEqual(JSON.parse(text(getInstance.stdout)),{id:'retry',type:'builtin.retry',description:'Retry policy',readOnly:true});
  const queryMatch=cli.run(['service','list','--query','  RETRY '],{env});
  assert.equal(queryMatch.exitCode,0);assert.equal(text(queryMatch.stdout),'["retry"]\n');
  const typeMatch=cli.run(['service','list','--type','builtin.retry'],{env});
  assert.equal(typeMatch.exitCode,0);assert.equal(text(typeMatch.stdout),'["retry"]\n');
  const noType=cli.run(['service','list','--type','BUILTIN.RETRY','--details'],{env});
  assert.equal(noType.exitCode,0);assert.deepEqual(JSON.parse(text(noType.stdout)),{context:'local',backend:'local',source:'local-catalog',instances:[],types:[]});
  const typeInfo=cli.run(['service','type','info','builtin.retry'],{env});
  assert.equal(typeInfo.exitCode,0);assert.equal(text(typeInfo.stderr),'');
  const retrySchema=JSON.parse('{"type":"object","properties":{"initial_ms":{"type":"integer","minimum":1,"maximum":18446744073709551615},"maximum_ms":{"type":"integer","minimum":1,"maximum":18446744073709551615}},"required":["initial_ms","maximum_ms"],"additionalProperties":false}');
  assert.deepEqual(JSON.parse(text(typeInfo.stdout)),{id:'builtin.retry',description:'Retry policy',publicConfigSchema:retrySchema});
  const methods=cli.run(['service','type','info','builtin.retry','--methods'],{env});
  assert.equal(methods.exitCode,0);assert.equal(text(methods.stderr),'');
  const live=JSON.parse(text(cli.run(['service','describe','retry'],{env}).stdout));
  assert.deepEqual(JSON.parse(text(methods.stdout)),{id:'builtin.retry',operations:live.operations});
  const methodArgs=['service','type','method','builtin.retry','delay'];
  const method=cli.run(methodArgs,{env});
  assert.equal(method.exitCode,0);assert.deepEqual(JSON.parse(text(method.stdout)),live.operations[0]);
  for(const [part,field] of [['input','inputSchema'],['output','outputSchema']]){
    const result=cli.run([...methodArgs,'--schema',part],{env});
    assert.equal(result.exitCode,0);assert.deepEqual(JSON.parse(text(result.stdout)),live.operations[0][field]);
    assert.equal(text(result.stderr),'');
  }
  const staticSampleArgs=['service','type','validate','builtin.retry','delay','--output','-'];
  const staticSample=Buffer.from('{"delay_ms":0}');
  const staticChecked=cli.run(staticSampleArgs,{stdin:staticSample,env});
  const staticNative=spawnSync(native,staticSampleArgs,{input:staticSample,env});
  assert.equal(staticChecked.exitCode,0);assert.equal(staticNative.status,0);
  assert.equal(text(staticChecked.stdout),'{"valid":true}\n');
  assert.deepEqual(staticChecked.stdout,new Uint8Array(staticNative.stdout));
  assert.deepEqual(staticChecked.stderr,new Uint8Array(staticNative.stderr));
  const missingConfigValidation=cli.run(['service','type','validate-config','builtin.retry','--input','-'],{env,stdin:new Uint8Array([255])});
  assert.equal(missingConfigValidation.exitCode,2);assert.equal(text(missingConfigValidation.stdout),'');
  assert.equal(text(missingConfigValidation.stderr),'invalid JSON input\n');
  const configSchema=cli.run(['service','type','info','builtin.retry','--schema'],{env});
  assert.equal(configSchema.exitCode,0);assert.deepEqual(JSON.parse(text(configSchema.stdout)),retrySchema);
  const sampleConfig=Buffer.from('{"initial_ms":10,"maximum_ms":25}');
  const configArgs=['service','type','validate-config','builtin.retry','--input','-'];
  const guestConfig=cli.run(configArgs,{env,stdin:sampleConfig});
  const nativeConfig=spawnSync(native,configArgs,{env,input:sampleConfig});
  assert.equal(guestConfig.exitCode,0);assert.equal(nativeConfig.status,0);
  assert.equal(text(guestConfig.stdout),'{"valid":true}\n');assert.deepEqual(guestConfig.stdout,new Uint8Array(nativeConfig.stdout));
  const outputArgs=['service','validate','retry','delay','--output','-'];
  const outputSample=Buffer.from('{"delay_ms":9007199254740993}');
  const checked=cli.run(outputArgs,{stdin:outputSample,env});
  const nativeChecked=spawnSync(native,outputArgs,{input:outputSample,env});
  assert.equal(checked.exitCode,0);assert.equal(nativeChecked.status,0);
  assert.deepEqual(checked.stdout,new Uint8Array(nativeChecked.stdout));
  assert.equal(text(checked.stdout),'{"valid":true}\n');
  assert.equal(text(checked.stderr),'');
  const wode=cli.run(['service','describe','retry','--wode-tools'],{env});
  assert.equal(wode.exitCode,0);assert.equal(text(wode.stderr),'');
  const wodeContract=JSON.parse(text(wode.stdout));
  assert.deepEqual(Object.keys(wodeContract),['tools']);
  assert.deepEqual(wodeContract.tools.delay.inputSchema,{type:'object',properties:{attempt:{type:'integer',minimum:0}},required:['attempt']});
  assert.deepEqual(wodeContract.tools.delay.annotations,{readOnlyHint:true});
  const metadata=cli.run(['service','describe','retry','--metadata'],{env});
  assert.equal(metadata.exitCode,0);assert.equal(text(metadata.stderr),'');
  assert.equal(text(metadata.stdout),'{"configuredId":"retry"}\n');
  const summary=cli.run(['service','describe','retry','--operations'],{env});
  assert.equal(summary.exitCode,0);assert.equal(text(summary.stderr),'');
  assert.deepEqual(JSON.parse(text(summary.stdout)),{name:'retry',operations:[{name:'delay',description:'Calculate retry delay in milliseconds',required:['attempt'],readOnly:true}]});
  for(const extra of [['--method','delay'],['--schema','input']]){
    const invalid=cli.run(['service','describe','retry','--operations',...extra],{env});
    assert.equal(invalid.exitCode,2);assert.equal(text(invalid.stdout),'');assert.equal(text(invalid.stderr),'invalid service description selection\n');
  }
});
test('guest binary data, independent stderr, bounded output, no automatic replay',async()=>{
  const cli=await loadWoodCli(bytes);
  const binary=Uint8Array.from({length:200000},(_,i)=>i%256);
  assert.deepEqual(cli.run(['cat'],{stdin:binary,stdoutCapacity:binary.length}).stdout,binary);
  assert.deepEqual(cli.run(['cat'],{stdin:binary,stdoutCapacity:1}),{abiError:'output-limit'});
  const missing=cli.run(['retry-delay','not-a-number']);
  assert.equal(missing.exitCode,2);assert.equal(missing.stdout.length,0);assert.ok(text(missing.stderr).length>0);
  assert.equal(text(cli.run(['env','X'],{env:{X:'中文'}}).stdout),'中文\n');
  assert.throws(()=>cli.run(['cat'],{stdoutCapacity:2**32}),RangeError);
  assert.equal(JSON.parse(text(cli.run(['retry-delay','3']).stdout)).delay_ms,2000);
});

test('explicit browser profiles use Blood context selection and stage only successful saves', async () => {
  const cli = await loadWoodCli(module);
  const config = {current_context:'local',defaults:[],profiles:[{name:'local',entries:[]},
    {name:'work',entries:[{key:'backend',value:'local'}]}, {name:'remote',entries:[{key:'backend',value:'remote'}]}]};
  const current = options => text(cli.run(['context','current'],options).stdout).trim();
  assert.equal(current({config}), 'local');
  assert.equal(current({config,env:{WOCTL_CONTEXT:'work'}}), 'work');
  assert.equal(text(cli.run(['--context','local','context','current'],{config,env:{WOCTL_CONTEXT:'work'}}).stdout),'local\n');
  assert.equal(cli.run(['--context','remote','retry-delay','0'],{config}).exitCode,2);
  const changed = cli.run(['context','use','work'],{config});
  assert.equal(changed.exitCode,0);
  assert.equal(text(changed.stdout),'work\n');
  assert.deepEqual(changed.configUpdate,{...config,current_context:'work'});
  assert.equal(current({config}), 'local');
  assert.equal(current({config:changed.configUpdate}), 'work');
  assert.equal(cli.run(['context','use','work']).exitCode,2); // unknown in legacy local-only ABI
  assert.equal(cli.run(['context','use','local']).exitCode,1); // legacy readonly Store
  assert.equal(cli.run(['context','use','missing'],{config}).configUpdate,undefined);
  assert.deepEqual(cli.run(['context','use','work'],{config,stdoutCapacity:1}),{abiError:'output-limit'});
  assert.deepEqual(cli.run(['context','use','work'],{config,configCapacity:1}),{abiError:'output-limit'});
  for (const config of ['{', '{"current_context":"local","current_context":"local","defaults":[],"profiles":[{"name":"local","entries":[]}]}',
    {current_context:'absent',defaults:[],profiles:[{name:'local',entries:[]}]},
    {current_context:'local',defaults:[],profiles:[{name:'local',entries:[]},{name:'local',entries:[]}]},
    {current_context:'local',defaults:[],profiles:[{name:'local',entries:[]}],unknown:true},
    {current_context:'local',defaults:[],profiles:[{name:'local',entries:[],extra:true}]},
    {current_context:'local',defaults:[{key:'backend',value:'local',extra:true}],profiles:[{name:'local',entries:[]}]}]) {
    assert.deepEqual(cli.run(['context','use','work'],{config}),{abiError:'invalid-request'});
  }
});

test('profile persistence is explicit, transactional at buffered result boundary and metadata-only',async()=>{
  const {createBrowserConfigStore}=await import('./config-store.mjs');
  let value=null,writes=0;
  const store=createBrowserConfigStore({getItem:()=>value,setItem:(_key,next)=>{writes++;value=next;}});
  const config={current_context:'local',defaults:[],profiles:[{name:'local',entries:[]},{name:'work',entries:[]}]};
  const cli=await loadWoodCli(module);
  assert.equal(cli.run(['context','current'],{configStore:store}).exitCode,0);
  assert.equal(writes,0);
  assert.equal(cli.run(['context','use','missing'],{config,configStore:store}).exitCode,2);
  assert.deepEqual(cli.run(['context','use','work'],{config,configStore:store,stdoutCapacity:1}),{abiError:'output-limit'});
  assert.deepEqual(cli.run(['context','use','work'],{config,configStore:store,configCapacity:1}),{abiError:'output-limit'});
  assert.deepEqual(cli.run(['context','use','work'],{config:'{bad',configStore:store}),{abiError:'invalid-request'});
  assert.deepEqual(cli.run(['context','use','work'],{config:{...config,unknown:'never-persist'},configStore:store}),{abiError:'invalid-request'});
  const cancelled=new AbortController();cancelled.abort();
  assert.deepEqual(cli.run(['context','use','work'],{config,configStore:store,signal:cancelled.signal}),{abiError:'cancelled'});
  assert.equal(writes,0);
  const secret={...config,defaults:[{key:'token',value:'not-for-local-storage'}]};
  assert.deepEqual(cli.run(['context','use','work'],{config:secret,configStore:store}),{abiError:'config-storage-failure'});
  assert.equal(writes,0);
  const write=cli.run(['context','use','work'],{config,configStore:store,env:{TOKEN:'not-for-local-storage'}});
  assert.equal(write.exitCode,0);assert.equal(writes,1);assert.ok(!value.includes('TOKEN')&&!value.includes('not-for-local-storage'));
  const afterReload=await loadWoodCli(module);
  assert.equal(text(afterReload.run(['context','current'],{configStore:store}).stdout),'work\n');
  assert.equal(text(afterReload.run(['--context','local','context','current'],{configStore:store}).stdout),'local\n');
  assert.equal(writes,1);assert.equal(JSON.parse(value).current_context,'work');
  const previous=value;
  const blocked=createBrowserConfigStore({getItem:()=>previous,setItem:()=>{throw new Error('QuotaExceeded');}});
  assert.deepEqual(cli.run(['context','use','local'],{configStore:blocked}),{abiError:'config-storage-failure'});
  assert.equal(value,previous);
  value='malformed';
  assert.deepEqual(cli.run(['context','current'],{configStore:store}),{abiError:'config-storage-failure'});
  assert.equal(writes,1);assert.equal(value,'malformed');
});


test('explicit browser and native context file hosts share command results', async()=>{
  const dir=await mkdtemp(join(tmpdir(),'wood-profile-parity-'));
  try {
    const file=join(dir,'profiles.json');
    const config={current_context:'local',defaults:[{key:'backend',value:'local'}],
      profiles:[{name:'local',entries:[]},{name:'work',entries:[]},{name:'remote',entries:[{key:'backend',value:'remote'}]}]};
    const cli=await loadWoodCli(module);
    await writeFile(file,JSON.stringify(config));
    for(const [args,env] of [
      [['context','list'],{}],[['context','current'],{WOCTL_CONTEXT:'work'}],
      [['--context','local','context','current'],{WOCTL_CONTEXT:'work'}],
      [['--context','remote','retry-delay','0'],{}],[['context','use','missing'],{}],
      [['context','use','work'],{}],
    ]) {
      const guest=cli.run(args,{config,env});
      const proc=spawnSync(native,args,{env:{...env,WOCTL_CONFIG:file}});
      assert.equal(proc.error,undefined);
      assert.equal(guest.exitCode,proc.status,args.join(' '));
      assert.deepEqual(guest.stdout,new Uint8Array(proc.stdout),args.join(' '));
      if (args[1] === 'remote') {
        // Native has a loopback backend, but this profile omits its endpoint.
        // WASM has no network backend; both reject before invoking anything.
        assert.equal(guest.exitCode,2);
        assert.match(text(guest.stderr),/backend is not available/);
        assert.match(text(proc.stderr),/remote backend requires remote_service/);
      } else {
        assert.deepEqual(guest.stderr,new Uint8Array(proc.stderr),args.join(' '));
      }
      if (guest.configUpdate) assert.deepEqual(guest.configUpdate,JSON.parse(await readFile(file,'utf8')));
    }
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('buffered service stdin shares native Blood parser and validates before invocation',async()=>{
  const cli=await loadWoodCli(module);
  const args=['service','call','retry','delay','--input','-'];
  for(const stdin of [new TextEncoder().encode('{"attempt":3}'), new Uint8Array([255]),new TextEncoder().encode('{} {}')]){
    const guest=cli.run(args,{stdin,env:{}});
    const proc=spawnSync(native,args,{input:stdin,env:{}});
    assert.equal(proc.error,undefined);
    assert.equal(guest.exitCode,proc.status);
    assert.deepEqual(guest.stdout,new Uint8Array(proc.stdout));
    assert.deepEqual(guest.stderr,new Uint8Array(proc.stderr));
  }
});

test('buffered catalog lists configured remote IDs without opening a remote request',async()=>{
  const cli=await loadWoodCli(module);
  const config={current_context:'remote',defaults:[],profiles:[{name:'remote',entries:[
    {key:'backend',value:'remote'},{key:'remote_service',value:'configured-id'},
    {key:'remote_url',value:'https://invalid.example/fixture-secret-path'}
  ]}]};
  const list=cli.run(['service','list'],{config});
  assert.equal(list.exitCode,0);
  assert.deepEqual(JSON.parse(text(list.stdout)),['configured-id']);
  const detailed=cli.run(['service','list','--details'],{config});
  assert.equal(detailed.exitCode,0);
  assert.deepEqual(JSON.parse(text(detailed.stdout)),{
    context:'remote',backend:'remote',source:'remote-config',
    instances:[{id:'configured-id',type:'remote',readOnly:false}],types:[{id:'remote'}]
  });
  assert.equal(detailed.stderr.length,0);
  assert.equal(detailed.configUpdate,undefined);
  const matched=cli.run(['service','list','--type','remote','--details'],{config});
  assert.equal(matched.exitCode,0);assert.deepEqual(matched.stdout,detailed.stdout);
  assert.equal(matched.stderr.length,0);assert.equal(matched.configUpdate,undefined);
  const unmatched=cli.run(['service','list','--type','builtin.retry','--details'],{config});
  assert.equal(unmatched.exitCode,0);
  assert.deepEqual(JSON.parse(text(unmatched.stdout)),{context:'remote',backend:'remote',source:'remote-config',instances:[],types:[]});
  assert.equal(unmatched.stderr.length,0);assert.equal(unmatched.configUpdate,undefined);
  const type=cli.run(['service','type','info','remote'],{config});
  assert.equal(type.exitCode,0);assert.deepEqual(JSON.parse(text(type.stdout)),{id:'remote'});
  assert.equal(type.stderr.length,0);assert.equal(type.configUpdate,undefined);
  const invalidInstance=structuredClone(config);
  invalidInstance.profiles[0].entries.find(x=>x.key==='remote_service').value='bad/service';
  const independentList=cli.run(['service','type','list'],{config:invalidInstance});
  assert.equal(independentList.exitCode,0);assert.deepEqual(JSON.parse(text(independentList.stdout)),[{id:'remote',hasPublicConfigSchema:false}]);
  const independent=cli.run(['service','type','info','remote'],{config:invalidInstance});
  assert.equal(independent.exitCode,0);assert.deepEqual(independent.stdout,type.stdout);
  assert.equal(independent.stderr.length,0);assert.equal(independent.configUpdate,undefined);
  const undeclared=cli.run(['service','type','info','remote','--methods'],{config:invalidInstance});
  assert.equal(undeclared.exitCode,2);assert.equal(text(undeclared.stdout),'');
  assert.equal(text(undeclared.stderr),'service type has no declared method contracts\n');
  const missingMethod=cli.run(['service','type','method','remote','anything'],{config:invalidInstance});
  assert.equal(missingMethod.exitCode,2);assert.equal(text(missingMethod.stdout),'');
  assert.equal(text(missingMethod.stderr),'service type has no declared method contracts\n');
  const missingValidation=cli.run(['service','type','validate','remote','anything','--input','-'],{config:invalidInstance,stdin:new Uint8Array([255])});
  assert.equal(missingValidation.exitCode,2);assert.equal(text(missingValidation.stdout),'');
  assert.equal(text(missingValidation.stderr),'service type has no declared method contracts\n');
});



test('native and browser context lifecycle uses the same snapshots, metadata-only storage and refusal semantics',async()=>{
  const {createBrowserConfigStore}=await import('./config-store.mjs');
  const dir=await mkdtemp(join(tmpdir(),'wood-context-lifecycle-'));
  try{
    const file=join(dir,'profiles.json');
    const initial={current_context:'local',defaults:[{key:'backend',value:'local'}],profiles:[{name:'local',entries:[]},{name:'old',entries:[{key:'backend',value:'remote'}]}]};
    await writeFile(file,JSON.stringify(initial));
    let value=JSON.stringify(initial),writes=0;
    const store=createBrowserConfigStore({getItem:()=>value,setItem:(_key,next)=>{writes++;value=next;}});
    const cli=await loadWoodCli(module);
    const mutate=(args,expectCode,env={})=>{
      const guest=cli.run(args,{env,configStore:store});
      const proc=spawnSync(native,args,{env:{...env,WOCTL_CONFIG:file}});
      assert.equal(proc.error,undefined);
      assert.equal(guest.exitCode,expectCode,args.join(' '));
      assert.equal(proc.status,expectCode,args.join(' '));
      assert.deepEqual(guest.stdout,new Uint8Array(proc.stdout));
      assert.deepEqual(guest.stderr,new Uint8Array(proc.stderr));
      return guest;
    };
    const created=mutate(['context','create','new.US-1'],0,{WOCTL_CONTEXT:'old'});
    const expected={...initial,profiles:[...initial.profiles,{name:'new.US-1',entries:[]}]};
    assert.deepEqual(created.configUpdate,expected);
    assert.deepEqual(JSON.parse(value),expected);assert.deepEqual(JSON.parse(await readFile(file,'utf8')),expected);
    assert.equal(writes,1);
    const before=value,nativeBefore=await readFile(file,'utf8');
    for(const args of [['context','create','new.US-1'],['context','create','../bad'],['context','remove','local'],['context','remove','missing']]){
      assert.equal(mutate(args,2).configUpdate,undefined);
      assert.equal(value,before);assert.equal(await readFile(file,'utf8'),nativeBefore);
    }
    assert.equal(writes,1);
    assert.deepEqual(cli.run(['context','create','overflow'],{configStore:store,stdoutCapacity:1}),{abiError:'output-limit'});
    assert.deepEqual(cli.run(['context','remove','new.US-1'],{configStore:store,configCapacity:1}),{abiError:'output-limit'});
    assert.equal(writes,1);
    const secret={...expected,defaults:[{key:'token',value:'never-persist'}]};
    assert.deepEqual(cli.run(['context','create','secret'],{config:secret,configStore:store}),{abiError:'config-storage-failure'});
    assert.equal(value,before);assert.equal(writes,1);
    const removed=mutate(['--context','new.US-1','context','remove','new.US-1'],0,{WOCTL_CONTEXT:'old'});
    assert.deepEqual(removed.configUpdate,initial);assert.equal(writes,2);
    assert.deepEqual(JSON.parse(value),initial);assert.deepEqual(JSON.parse(await readFile(file,'utf8')),initial);
    const stale={WOCTL_CONTEXT:'new.US-1'}; // profile was just removed
    assert.deepEqual(JSON.parse(text(mutate(['context','list'],0,stale).stdout)),['local','old']);
    assert.deepEqual(JSON.parse(text(mutate(['--context','absent','context','list'],0,stale).stdout)),['local','old']);
    for(const args of [['context','current'],['context','get','backend'],['context','set','backend','local'],['context','unset','backend'],['service','list'],['service','describe','retry'],['retry-delay','0']]){
      assert.equal(mutate(args,2,stale).configUpdate,undefined);
    }
    assert.equal(writes,2);assert.deepEqual(JSON.parse(value),initial);
    const recreated=mutate(['context','create','new.US-1'],0,stale);
    assert.deepEqual(recreated.configUpdate,expected);assert.equal(writes,3);
    assert.equal(text(mutate(['context','current'],0,stale).stdout),'new.US-1\n');
    const unknown={WOCTL_CONTEXT:'absent'};
    assert.equal(mutate(['context','use','old'],0,unknown).configUpdate.current_context,'old');assert.equal(writes,4);
    assert.equal(mutate(['context','remove','old'],2,unknown).configUpdate,undefined);assert.equal(writes,4);
    assert.equal(mutate(['context','use','local'],0,unknown).configUpdate.current_context,'local');assert.equal(writes,5);
    assert.deepEqual(mutate(['context','remove','new.US-1'],0,unknown).configUpdate,initial);assert.equal(writes,6);
    assert.deepEqual(JSON.parse(value),initial);assert.deepEqual(JSON.parse(await readFile(file,'utf8')),initial);
    const reloaded=await loadWoodCli(module);
    assert.equal(text(reloaded.run(['context','current'],{configStore:store}).stdout),'local\n');
    assert.deepEqual(JSON.parse(text(reloaded.run(['context','list'],{configStore:store}).stdout)),['local','old']);
    assert.equal(reloaded.run(['context','create','unsaved']).exitCode,1); // legacy readonly guest
  }finally{await rm(dir,{recursive:true,force:true});}
});

test('nonsecret profile setting edits preserve source precedence, explicit empty and native/browser snapshots',async()=>{
  const {createBrowserConfigStore}=await import('./config-store.mjs');
  const dir=await mkdtemp(join(tmpdir(),'wood-context-settings-'));
  try{
    const file=join(dir,'profiles.json');
    const initial={current_context:'local',defaults:[{key:'backend',value:'local'}],profiles:[{name:'local',entries:[]},{name:'work',entries:[]}]};
    await writeFile(file,JSON.stringify(initial));
    let value=JSON.stringify(initial),writes=0;
    const store=createBrowserConfigStore({getItem:()=>value,setItem:(_key,next)=>{writes++;value=next;}});
    const cli=await loadWoodCli(module), args=(action,...values)=>['--context','work','context',action,...values];
    const run=(argv,code=0,env={})=>{
      const guest=cli.run(argv,{env,configStore:store});
      const proc=spawnSync(native,argv,{env:{...env,WOCTL_CONFIG:file}});
      assert.equal(proc.error,undefined);assert.equal(guest.exitCode,code);assert.equal(proc.status,code);
      assert.deepEqual(guest.stdout,new Uint8Array(proc.stdout));assert.deepEqual(guest.stderr,new Uint8Array(proc.stderr));
      return guest;
    };
    const output=r=>JSON.parse(text(r.stdout));
    assert.deepEqual(output(run(args('get','backend'))),{context:'work',key:'backend',present:true,source:'default',value:'local'});
    assert.deepEqual(output(run(args('get','remote_service'))),{context:'work',key:'remote_service',present:false});
    assert.equal(writes,0);
    let edited=run(args('set','backend',''));
    assert.deepEqual(output(edited),{context:'work',key:'backend',changed:true});
    const empty={...initial,profiles:[initial.profiles[0],{name:'work',entries:[{key:'backend',value:''}]}]};
    assert.deepEqual(edited.configUpdate,empty);assert.deepEqual(JSON.parse(value),empty);assert.deepEqual(JSON.parse(await readFile(file,'utf8')),empty);
    assert.deepEqual(output(run(args('get','backend'))),{context:'work',key:'backend',present:true,source:'profile',value:''});
    assert.deepEqual(output(run(args('get','backend'),0,{WOCTL_CONTEXT:'local',WOCTL_BACKEND:'remote'})),{context:'work',key:'backend',present:true,source:'environment',value:'remote'});
    assert.deepEqual(output(run(args('get','backend'),0,{WOCTL_BACKEND:''})),{context:'work',key:'backend',present:true,source:'environment',value:''});
    assert.equal(run(args('set','backend','')).configUpdate,undefined);assert.equal(writes,1);
    const before=value,nativeBefore=await readFile(file,'utf8');
    for(const argv of [args('get','token'),args('set','token','never-log'),args('unset','token'),args('set','remote_url','https://user:never-log@invalid.test/'),args('set','backend','never-log')]){
      const failed=run(argv,2);assert.equal(failed.stdout.length,0);assert.ok(!text(failed.stderr).includes('never-log'));assert.equal(value,before);assert.equal(await readFile(file,'utf8'),nativeBefore);
    }
    assert.deepEqual(cli.run(args('set','backend','remote'),{configStore:store,stdoutCapacity:1}),{abiError:'output-limit'});
    assert.deepEqual(cli.run(args('set','backend','remote'),{configStore:store,configCapacity:1}),{abiError:'output-limit'});
    assert.equal(value,before);assert.equal(writes,1);
    edited=run(args('unset','backend'));
    assert.deepEqual(output(edited),{context:'work',key:'backend',changed:true});
    assert.deepEqual(edited.configUpdate,initial);assert.deepEqual(JSON.parse(value),initial);assert.equal(writes,2);
    assert.deepEqual(output(run(args('get','backend'))),{context:'work',key:'backend',present:true,source:'default',value:'local'});
    assert.equal(run(args('unset','backend')).configUpdate,undefined);assert.equal(writes,2);
    // Remote IDs/endpoints are valid in explicit staged snapshots, but never
    // silently broaden the metadata-only persistent browser storage policy.
    const endpoint='http://127.0.0.1:43210';
    const staged=cli.run(args('set','remote_url',endpoint),{config:initial});
    assert.equal(staged.exitCode,0);
    assert.deepEqual(output(cli.run(args('get','remote_url'),{config:staged.configUpdate})),{context:'work',key:'remote_url',present:true,source:'profile',value:endpoint});
    const service=cli.run(args('set','remote_service','fixture'),{config:staged.configUpdate});
    assert.equal(service.exitCode,0);
    assert.deepEqual(output(cli.run(args('get','remote_service'),{config:service.configUpdate})),{context:'work',key:'remote_service',present:true,source:'profile',value:'fixture'});
    assert.deepEqual(cli.run(args('set','remote_url',endpoint),{configStore:store}),{abiError:'config-storage-failure'});
    assert.equal(writes,2);
    const unsafe={...initial,profiles:[initial.profiles[0],{name:'work',entries:[{key:'remote_url',value:'https://user:never-log@invalid.test'}]}]};
    const hidden=cli.run(args('get','remote_url'),{config:unsafe});
    assert.equal(hidden.exitCode,2);assert.equal(hidden.stdout.length,0);assert.ok(!text(hidden.stderr).includes('never-log'));
  }finally{await rm(dir,{recursive:true,force:true});}
});
