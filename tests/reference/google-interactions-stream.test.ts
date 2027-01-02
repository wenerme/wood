import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/interactions-tool-stream.json',import.meta.url),'utf8'));
function reply(events:unknown[]){
  const bytes=new TextEncoder().encode(events.map(event=>'data: '+JSON.stringify(event)+'\r\n\r\n').join('')+'data: [DONE]\r\n\r\n');
  let offset=0;
  return new Response(new ReadableStream<Uint8Array>({pull(controller){
    if(offset===bytes.length)return controller.close();
    controller.enqueue(bytes.slice(offset,++offset));
  }}),{status:200,headers:{'content-type':'text/event-stream'}});
}
it('official Interactions SDK streams native call, then explicit caller-provided result',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe(fixture.method);
      expect(r.headers.get('content-type')).toBe('application/json');
      expect(r.headers.get('accept')).toBe('text/event-stream');
      expect(r.headers.get('x-goog-api-key')).toBe('offline-test-key');
      expect(await r.json()).toEqual(fixture.bodies[n]);
      return reply(fixture.events[n++]);
    });
    const g=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const first=[];
    for await(const event of await g.interactions.create({model:'fixture',input:'Color?',stream:true,automatic_continuation:false,tools:fixture.bodies[0].tools}))first.push(event);
    expect(first).toEqual(fixture.events[0]);
    expect(fetch).toHaveBeenCalledTimes(1);
    // No tool executor: this is a static, caller-provided fixture result.
    const last=[];
    for await(const event of await g.interactions.create({model:'fixture',previous_interaction_id:'fixture-first',input:[{call_id:'call_fixture',result:'blue',type:'function_result'}],stream:true,automatic_continuation:false,tools:fixture.bodies[1].tools}))last.push(event);
    expect(last).toEqual(fixture.events[1]);
    expect(fetch).toHaveBeenCalledTimes(2);
  }finally{vi.unstubAllGlobals()}
});

import {renderInteractionsStreamReplay,replayUrl} from './google-interactions-stream-replay.ts';
it('native streaming replay is current with independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderInteractionsStreamReplay());
});
