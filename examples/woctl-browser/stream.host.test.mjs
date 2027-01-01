import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {verifyStreamGate} from './stream-gate.mjs';
test('freestanding Blood session is incremental, bounded, cancellable and isolated',{timeout:15000},async()=>{
  const wasm=await readFile(new URL('../../target/woctl-browser.wasm',import.meta.url));
  const actual=await verifyStreamGate(wasm);
  assert.deepEqual(actual,{preEofA:16384,consumerStalledPulls:1,sourcePulls:3,outputChunks:2,cancelledSourceCalls:1,staleOutput:0,blockedPulls:1,blockedOutputs:1,freshOutputBytes:9});
});
