import {GoogleGenAI} from '@google/genai';
import {createGoogleGenerativeAI} from '@ai-sdk/google';
import {streamText} from 'ai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/generate-multichunk.json',import.meta.url),'utf8'));
function reply(events:unknown[]){
  const data=events.map(event=>'data: '+JSON.stringify(event)+'\r\n\r\n').join('');
  const bytes=new TextEncoder().encode(data);
  let offset=0;
  return new Response(new ReadableStream<Uint8Array>({pull(controller){
    if(offset===bytes.length)return controller.close();
    controller.enqueue(bytes.slice(offset,++offset));
  }}),{status:200,headers:{'content-type':'text/event-stream'}});
}
it('official Google SDK preserves ordered multi-frame observations and accepts complete EOF without DONE',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe('POST');
      expect(r.headers.get('content-type')).toBe('application/json');
      return reply(fixture.events);
    });
    const g=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const chunks=[];
    for await(const chunk of await g.models.generateContentStream({model:'fixture',contents:'Fixture',config:{automaticFunctionCalling:{disable:true}}}))chunks.push(chunk);
    expect(chunks).toHaveLength(3);
    for(let i=0;i<chunks.length;i++){
      expect(chunks[i].candidates).toEqual(fixture.events[i].candidates);
      expect(chunks[i].usageMetadata).toEqual(fixture.events[i].usageMetadata);
    }
    expect(fetch).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllGlobals()}
});
it('Vercel adapter collects complete text and final cumulative usage without double counting',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe('POST');
      return reply(fixture.events);
    });
    const model=createGoogleGenerativeAI({apiKey:'offline-test-key',baseURL:'https://fixture.invalid/v1beta',fetch}).chat('fixture');
    const stream=streamText({model,prompt:'Fixture',maxRetries:0});
    const parts=[];
    for await(const part of stream.fullStream)parts.push(part);
    expect(parts.filter(p=>p.type==='error')).toEqual([]);
    expect(await stream.text).toBe(fixture.expected.text);
    expect(parts.find(p=>p.type==='finish')).toMatchObject({finishReason:fixture.expected.finishReason,rawFinishReason:fixture.expected.rawFinishReason});
    const {inputTokens,outputTokens,totalTokens}=fixture.expected;
    expect(await stream.totalUsage).toMatchObject({inputTokens,outputTokens,totalTokens});
    expect(fetch).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllGlobals()}
});

it('official SDK returns a partial stream at complete transport EOF without inventing finish',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    const fetch=vi.fn(async()=>reply([fixture.events[0]]));
    const g=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const chunks=[];
    for await(const chunk of await g.models.generateContentStream({model:'fixture',contents:'Fixture',config:{automaticFunctionCalling:{disable:true}}}))chunks.push(chunk);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].candidates).toEqual(fixture.events[0].candidates);
    expect(chunks[0].candidates?.[0]?.finishReason).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllGlobals()}
});

import {renderMultichunkReplay,replayUrl} from './google-multichunk-replay.ts';
it('native multi-frame replay is current with the independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderMultichunkReplay());
});
