import { createAnthropic } from '@ai-sdk/anthropic';
import { jsonSchema, streamText, tool } from 'ai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const endpoint = 'https://fixture.invalid/v1/messages';
const question = 'What is the fixture color?';
const fixtureTools = {
  fixture_color: tool({
    description: 'Fixed test color; no executor is registered.',
    inputSchema: jsonSchema<Record<string, never>>({ type: 'object', properties: {}, additionalProperties: false }),
  }),
};
const first = [
  {type:'message_start',message:{type:'message',id:'msg_1',model:'fixture',role:'assistant',content:[],usage:{input_tokens:10,output_tokens:0},stop_reason:null,stop_sequence:null}},
  {type:'content_block_start',index:0,content_block:{type:'tool_use',id:'tool_color',name:'fixture_color',input:{}}},
  {type:'content_block_delta',index:0,delta:{type:'input_json_delta',partial_json:'{'}},
  {type:'content_block_delta',index:0,delta:{type:'input_json_delta',partial_json:'}'}},
  {type:'content_block_stop',index:0},
  {type:'message_delta',delta:{stop_reason:'tool_use',stop_sequence:null},usage:{output_tokens:3}},
  {type:'message_stop'},
];
const second = [
  {type:'message_start',message:{type:'message',id:'msg_2',model:'fixture',role:'assistant',content:[],usage:{input_tokens:15,output_tokens:0},stop_reason:null,stop_sequence:null}},
  {type:'content_block_start',index:0,content_block:{type:'text',text:''}},
  {type:'content_block_delta',index:0,delta:{type:'text_delta',text:'Blue.'}},
  {type:'content_block_stop',index:0},
  {type:'message_delta',delta:{stop_reason:'end_turn',stop_sequence:null},usage:{output_tokens:2}},
  {type:'message_stop'},
];
function reply(events: {type:string}[]) {
  const bytes = new TextEncoder().encode(events.map(event => `event: ${event.type}\r\ndata: ${JSON.stringify(event)}\r\n\r\n`).join(''));
  let offset = 0;
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset === bytes.length) return controller.close();
      controller.enqueue(bytes.slice(offset, ++offset));
    },
  }), { status:200, headers:{'content-type':'text/event-stream'} });
}
function model(fetch: typeof globalThis.fetch) {
  return createAnthropic({apiKey:'offline-test-key',baseURL:'https://fixture.invalid/v1',fetch})('fixture');
}
describe('offline Anthropic explicit two-turn workflow (Vercel AI SDK reference)', () => {
  beforeEach(() => vi.stubGlobal('fetch', () => { throw new Error('Network forbidden in reference tests'); }));
  afterEach(() => vi.unstubAllGlobals());
  it('emits fixed tool use, preserves ID in explicit history and reports final text and usage', async () => {
    const fetch = vi.fn(async (raw: URL | RequestInfo, init?: RequestInit) => {
      const req = new Request(raw, init);
      expect(req.url).toBe(endpoint);
      expect(req.method).toBe('POST');
      expect(req.headers.get('anthropic-version')).toBe('2023-06-01');
      const body = await req.json();
      const expectedBase={
        model:'fixture',max_tokens:32,stream:true,
        tools:[{
          name:'fixture_color',description:'Fixed test color; no executor is registered.',
          input_schema:{type:'object',properties:{},additionalProperties:false},
          eager_input_streaming:true,
        }],
        tool_choice:{type:'auto'},
      };
      if (fetch.mock.calls.length === 1) {
        expect(body).toEqual({...expectedBase,messages:[{role:'user',content:[{type:'text',text:question}]}]});
        return reply(first);
      }
      expect(fetch.mock.calls.length).toBe(2);
      expect(body).toEqual({...expectedBase,messages:[
        {role:'user',content:[{type:'text',text:question}]},
        {role:'assistant',content:[{type:'tool_use',id:'tool_color',name:'fixture_color',input:{}}]},
        {role:'user',content:[{type:'tool_result',tool_use_id:'tool_color',content:'blue'}]},
      ]});
      return reply(second);
    });
    const initial = streamText({model:model(fetch),prompt:question,tools:fixtureTools,maxOutputTokens:32,maxRetries:0});
    const parts = [];
    for await (const part of initial.fullStream) parts.push(part);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(parts.filter(part=>part.type==='error')).toEqual([]);
    expect(parts.filter(part=>part.type==='tool-call')).toEqual([
      expect.objectContaining({toolCallId:'tool_color',toolName:'fixture_color',input:{}}),
    ]);
    expect(parts.filter(part=>part.type==='tool-input-delta').map(part=>part.delta)).toEqual(['{','}']);
    expect(await initial.totalUsage).toMatchObject({inputTokens:10,outputTokens:3,totalTokens:13});
    const continued = streamText({
      model:model(fetch),tools:fixtureTools,maxOutputTokens:32,maxRetries:0,
      messages:[
        {role:'user',content:question},
        {role:'assistant',content:[{type:'tool-call',toolCallId:'tool_color',toolName:'fixture_color',input:{}}]},
        {role:'tool',content:[{type:'tool-result',toolCallId:'tool_color',toolName:'fixture_color',output:{type:'text',value:'blue'}}]},
      ],
    });
    const last = [];
    for await (const part of continued.fullStream) last.push(part);
    expect(last.filter(part=>part.type==='error')).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(await continued.text).toBe('Blue.');
    expect(await continued.totalUsage).toMatchObject({inputTokens:15,outputTokens:2,totalTokens:17});
  });
  it('reports fixed overloaded HTTP rejection without retry or continuation', async () => {
    const fetch=vi.fn(async()=>new Response(JSON.stringify({type:'error',error:{type:'overloaded_error',message:'fixture only'}}),{status:529,headers:{'content-type':'application/json'}}));
    const initial=streamText({model:model(fetch),prompt:'Fixture only',maxOutputTokens:32,maxRetries:0});
    const parts=[];
    for await(const part of initial.fullStream) parts.push(part);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(parts).toContainEqual(expect.objectContaining({type:'error',error:expect.objectContaining({statusCode:529})}));
  });
});
