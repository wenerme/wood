import {GoogleGenAI} from '@google/genai';
import {createGoogleGenerativeAI} from '@ai-sdk/google';
import {streamText,tool,jsonSchema} from 'ai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/generate-parallel-call-stream.json',import.meta.url),'utf8'));
function reply(events:unknown[]=fixture.events){
  const data=events.map((event:unknown)=>'data: '+JSON.stringify(event)+'\r\n\r\n').join('');
  const bytes=new TextEncoder().encode(data);
  let offset=0;
  return new Response(new ReadableStream<Uint8Array>({pull(controller){
    if(offset===bytes.length)return controller.close();
    controller.enqueue(bytes.slice(offset,++offset));
  }}),{status:200,headers:{'content-type':'text/event-stream'}});
}
it('official Gemini native stream preserves parallel complete function-call parts and absent ID',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe('POST');
      expect(await r.json()).toEqual(n===0?fixture.body:fixture.continuation.body);
      return reply(n++===0?fixture.events:fixture.continuation.events);
    });
    const g=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const chunks=[];
    for await(const chunk of await g.models.generateContentStream({model:'fixture',contents:'Fixture',config:{automaticFunctionCalling:{disable:true},tools:[{functionDeclarations:fixture.expected.calls.map((c:{name:string})=>({name:c.name,parametersJsonSchema:{type:'object'}}))}]}}))chunks.push(chunk);
    expect(chunks).toHaveLength(3);
    for(let i=0;i<chunks.length;i++){
      expect(chunks[i].candidates).toEqual(fixture.events[i].candidates);
      expect(chunks[i].usageMetadata).toEqual(fixture.events[i].usageMetadata);
    }
    expect(fetch).toHaveBeenCalledTimes(1);
    // Explicit caller-supplied fixture results, never a tool executor.
    const last=[];
    for await(const chunk of await g.models.generateContentStream({model:'fixture',contents:fixture.continuation.body.contents,config:{automaticFunctionCalling:{disable:true},tools:fixture.body.tools}}))last.push(chunk);
    expect(last).toHaveLength(1);
    expect(last[0].candidates).toEqual(fixture.continuation.events[0].candidates);
    expect(last[0].usageMetadata).toEqual(fixture.continuation.events[0].usageMetadata);
    expect(fetch).toHaveBeenCalledTimes(2);
  }finally{vi.unstubAllGlobals()}
});
it('Vercel normalizes native calls with explicit or generated ID, without executing either',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe('POST');
      return reply();
    });
    const model=createGoogleGenerativeAI({apiKey:'offline-test-key',baseURL:'https://fixture.invalid/v1beta',fetch}).chat('fixture');
    const stream=streamText({model,prompt:'Fixture',maxRetries:0,tools:{
      fixture_color:tool({inputSchema:jsonSchema<{kind:string}>({type:'object',properties:{kind:{type:'string'}},required:['kind']})}),
      fixture_size:tool({inputSchema:jsonSchema<{unit:string}>({type:'object',properties:{unit:{type:'string'}},required:['unit']})}),
    }});
    const parts=[];
    for await(const part of stream.fullStream)parts.push(part);
    expect(parts.filter(p=>p.type==='error')).toEqual([]);
    expect(parts.filter(p=>p.type==='tool-call')).toEqual([
      expect.objectContaining({toolName:'fixture_color',toolCallId:'call-color',input:{kind:'fixture'}}),
      expect.objectContaining({toolName:'fixture_size',toolCallId:expect.any(String),input:{unit:'fixture'}}),
    ]);
    expect(parts.filter(p=>p.type==='tool-result')).toEqual([]);
    expect(await stream.text).toBe(fixture.expected.text);
    expect(parts.find(p=>p.type==='finish')).toMatchObject({finishReason:fixture.expected.finishReason,rawFinishReason:fixture.expected.rawFinishReason});
    const {inputTokens,outputTokens,totalTokens}=fixture.expected;
    expect(await stream.totalUsage).toMatchObject({inputTokens,outputTokens,totalTokens});
    expect(fetch).toHaveBeenCalledTimes(1);
  }finally{vi.unstubAllGlobals()}
});

import {renderParallelReplay,replayUrl} from './google-parallel-call-replay.ts';
it('native parallel-call and explicit continuation replay matches independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderParallelReplay());
});
