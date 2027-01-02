import { GoogleGenAI } from '@google/genai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText, tool, jsonSchema } from 'ai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const fixture = JSON.parse(readFileSync(new URL('../../fixtures/reference/google/generate-tool-stream.json', import.meta.url), 'utf8'));
function reply(event: unknown) {
  const bytes = new TextEncoder().encode('data: ' + JSON.stringify(event) + '\r\n\r\n');
  let offset = 0;
  return new Response(new ReadableStream<Uint8Array>({ pull(controller) {
    if (offset === bytes.length) return controller.close();
    controller.enqueue(bytes.slice(offset, ++offset));
  } }), {status:200, headers:{'content-type':'text/event-stream'}});
}
describe('Google pinned executable reference, offline tool history', () => {
  beforeEach(() => vi.stubGlobal('fetch', () => { throw new Error('Network forbidden'); }));
  afterEach(() => vi.unstubAllGlobals());
  it('official SDK generates both native requests and decodes response/tool history', async () => {
    let count = 0;
    const fetch = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const request = new Request(input, init);
      expect(request.url).toBe(fixture.endpoint);
      expect(request.method).toBe(fixture.method);
      expect(request.headers.get('content-type')).toBe('application/json');
      expect(request.headers.get('x-goog-api-key')).toBe('offline-test-key');
      expect(request.headers.get('x-goog-api-client')).toContain('google-genai-sdk/3.12.0');
      expect(await request.json()).toEqual(fixture.bodies[count]);
      return reply(fixture.events[count++]);
    });
    const client = new GoogleGenAI({apiKey:'offline-test-key', httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const config = {tools:fixture.bodies[0].tools,automaticFunctionCalling:{disable:true}};
    const first = [];
    for await (const chunk of await client.models.generateContentStream({model:'fixture',contents:fixture.bodies[0].contents,config})) first.push(chunk);
    expect(first).toHaveLength(1);
    expect(first[0].candidates).toEqual(fixture.events[0].candidates);
    expect(first[0].usageMetadata).toEqual(fixture.events[0].usageMetadata);
    const last = [];
    // Explicit fixture result, no executor or automatic function calling.
    for await (const chunk of await client.models.generateContentStream({model:'fixture',contents:fixture.bodies[1].contents,config})) last.push(chunk);
    expect(last).toHaveLength(1);
    expect(last[0].candidates).toEqual(fixture.events[1].candidates);
    expect(last[0].usageMetadata).toEqual(fixture.events[1].usageMetadata);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('Vercel normalizes corroborated candidate, thought, prompt and tool counts', async () => {
    const fetch = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const request = new Request(input, init);
      expect(request.url).toBe(fixture.endpoint);
      expect(request.method).toBe('POST');
      return reply(fixture.accounting.raw);
    });
    const model = createGoogleGenerativeAI({apiKey:'offline-test-key',baseURL:'https://fixture.invalid/v1beta',fetch}).chat('fixture');
    const stream = streamText({model,prompt:'Color?',maxRetries:0});
    const parts = [];
    for await (const part of stream.fullStream) parts.push(part);
    expect(parts.filter(p=>p.type==='error')).toEqual([]);
    expect(await stream.totalUsage).toMatchObject(fixture.accounting.expected);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('Vercel normalized tool call differs deliberately from raw STOP, same usage', async () => {
    const fetch = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const request = new Request(input, init);
      expect(request.url).toBe(fixture.endpoint);
      expect(request.method).toBe('POST');
      expect(request.headers.get('content-type')).toBe('application/json');
      expect(request.headers.get('x-goog-api-key')).toBe('offline-test-key');
      expect(request.headers.get('user-agent')).toContain('ai-sdk-google/4.0.150');
      expect(await request.json()).toEqual({...fixture.bodies[0],toolConfig:{functionCallingConfig:{mode:'AUTO'}}});
      return reply(fixture.events[0]);
    });
    const model = createGoogleGenerativeAI({apiKey:'offline-test-key',baseURL:'https://fixture.invalid/v1beta',fetch}).chat('fixture');
    const stream = streamText({model,prompt:'Color?',maxRetries:0,tools:{fixture_color:tool({description:'Fixture',inputSchema:jsonSchema<{kind:string}>({type:'object',properties:{kind:{type:'string'}},required:['kind']})})}});
    const parts = [];
    for await (const part of stream.fullStream) parts.push(part);
    expect(parts.filter(p=>p.type==='error')).toEqual([]);
    expect(parts.filter(p=>p.type==='tool-call')).toEqual([expect.objectContaining({toolName:fixture.normalized.toolName,input:fixture.normalized.input,toolCallId:expect.any(String)})]);
    expect(parts.find(p=>p.type==='finish')).toMatchObject({finishReason:fixture.normalized.finishReason,rawFinishReason:fixture.normalized.rawFinishReason});
    expect(await stream.totalUsage).toMatchObject({inputTokens:3,outputTokens:2,totalTokens:5});
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

import { renderGoogleReplay, replayUrl } from './google-replay.ts';
it('native Blood replay source is current with shared independent fixture', () => {
  expect(readFileSync(replayUrl,'utf8')).toBe(renderGoogleReplay());
});

import {renderGoogleGenmsgReplay,genmsgReplayUrl} from './google-genmsg-replay.ts';
it('native GenMsg usage replay matches the independent SDK fixture',()=>{
  expect(readFileSync(genmsgReplayUrl,'utf8')).toBe(renderGoogleGenmsgReplay());
});
