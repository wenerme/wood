import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
    ['--help'], ['--version'], ['context','list'], ['context','current'], ['service','list'],
    ['service','describe','retry'], ['service','call','retry','delay','--input','{"attempt":3}'],
    ['retry-delay','100'], ['retry-delay','invalid'], ['service','call','missing','method'],
    ['--context','unknown','retry-delay','0'], ['env','WOOD_SAMPLE'], ['cat'],
  ];
  const input = new Uint8Array([0,255,128,13,10]);
  const env = {WOOD_SAMPLE:'空 白'};
  for (const args of cases) {
    const guest = cli.run(args, {stdin:input,env});
    const process = spawnSync(native, args, {input,env});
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
