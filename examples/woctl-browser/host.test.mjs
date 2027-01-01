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
    ['--help'], ['--version'], ['context','list'], ['context','current'], ['service','list'], ['service','list','--details'],
    ['service','describe','retry'], ['service','call','retry','delay','--input','{"attempt":3}'],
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
});
