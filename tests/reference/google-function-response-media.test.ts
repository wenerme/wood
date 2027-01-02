import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/function-response-media.json',import.meta.url),'utf8'));
it('official GenAI preserves caller-supplied function result media references without accessing media',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe('POST');
      expect(await r.json()).toEqual(fixture.body);
      const data=new TextEncoder().encode('data: '+JSON.stringify(fixture.event)+'\r\n\r\n');
      let offset=0;
      return new Response(new ReadableStream<Uint8Array>({pull(controller){
        if(offset===data.length)return controller.close();
        controller.enqueue(data.slice(offset,++offset));
      }}),{status:200,headers:{'content-type':'text/event-stream'}});
    });
    const g=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const chunks=[];
    for await(const chunk of await g.models.generateContentStream({model:'fixture',contents:fixture.body.contents,config:{automaticFunctionCalling:{disable:true},tools:fixture.body.tools}}))chunks.push(chunk);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].candidates).toEqual(fixture.event.candidates);
    expect(chunks[0].usageMetadata).toEqual(fixture.event.usageMetadata);
    expect(fetch).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllGlobals()}
});

import {renderFunctionMediaReplay,replayUrl} from './google-function-response-media-replay.ts';
it('typed native media function result replay matches independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderFunctionMediaReplay());
});
