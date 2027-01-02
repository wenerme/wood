import { createOpenAI } from '@ai-sdk/openai';
import { jsonSchema, streamText, tool } from 'ai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const endpoint = 'https://fixture.invalid/v1/responses';
const call = {
  type: 'function_call', call_id: 'call_color', name: 'fixture_color',
  arguments: '{}', id: 'fc_1', status: 'completed',
};
const usage1 = { input_tokens: 10, output_tokens: 3, total_tokens: 13 };
const usage2 = { input_tokens: 15, output_tokens: 2, total_tokens: 17 };

// The SDK additionally requires created_at and model in lifecycle metadata.
// These are inert fixtures; there is no direct model access or tool executor.
const first = [
  { type: 'response.created', sequence_number: 0, response: { id: 'resp_1', object: 'response', created_at: 1, model: 'fixture', output: [], status: 'in_progress' } },
  { type: 'response.output_item.added', sequence_number: 1, output_index: 0, item: { ...call, arguments: '', status: 'in_progress' } },
  { type: 'response.function_call_arguments.delta', sequence_number: 2, item_id: 'fc_1', output_index: 0, delta: '{' },
  { type: 'response.function_call_arguments.delta', sequence_number: 3, item_id: 'fc_1', output_index: 0, delta: '}' },
  { type: 'response.function_call_arguments.done', sequence_number: 4, item_id: 'fc_1', output_index: 0, arguments: '{}' },
  { type: 'response.output_item.done', sequence_number: 5, output_index: 0, item: call },
  { type: 'response.completed', sequence_number: 6, response: { id: 'resp_1', object: 'response', output: [call], status: 'completed', usage: usage1 } },
];

const message = { type: 'message', id: 'msg_1', role: 'assistant', status: 'completed', content: [{type:'output_text',text:'Blue.',annotations:[]}] };
const second = [
  { type: 'response.created', sequence_number: 0, response: { id: 'resp_2', object: 'response', created_at: 2, model: 'fixture', output: [], status: 'in_progress' } },
  { type: 'response.output_item.added', sequence_number: 1, output_index: 0, item: { type: 'message', id: 'msg_1', role: 'assistant', status: 'in_progress', content: [] } },
  { type: 'response.output_text.delta', sequence_number: 2, item_id: 'msg_1', output_index: 0, content_index: 0, delta: 'Blue.', logprobs: [] },
  { type: 'response.output_item.done', sequence_number: 3, output_index: 0, item: message },
  { type: 'response.completed', sequence_number: 4, response: { id: 'resp_2', object: 'response', output: [message], status: 'completed', usage: usage2 } },
];

function reply(events: unknown[]) {
  const bytes = new TextEncoder().encode(events.map(event => `data: ${JSON.stringify(event)}\r\n\r\n`).join(''));
  let offset = 0;
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset === bytes.length) return controller.close();
      controller.enqueue(bytes.slice(offset, ++offset));
    },
  }), { status: 200, headers: { 'content-type': 'text/event-stream' } });
}
function fixtureModel(fetch: typeof globalThis.fetch) {
  return createOpenAI({ apiKey: 'offline-test-key', baseURL: 'https://fixture.invalid/v1', fetch }).responses('fixture');
}
const fixtureTools = {
  fixture_color: tool({
    inputSchema: jsonSchema<Record<string, never>>({ type: 'object', properties: {}, additionalProperties: false }),
    description: 'Fixed test color; no executor is registered.',
  }),
};

describe('offline Responses explicit two-turn workflow (Vercel AI SDK reference)', () => {
  beforeEach(() => vi.stubGlobal('fetch', () => { throw new Error('Network forbidden in reference tests'); }));
  afterEach(() => vi.unstubAllGlobals());

  it('emits the function call, accepts one explicitly supplied fixture result and returns final text/usage', async () => {
    const fetch = vi.fn(async (raw: URL | RequestInfo, init?: RequestInit) => {
      const req = new Request(raw, init);
      expect(req.url).toBe(endpoint);
      expect(req.method).toBe('POST');
      const body = await req.json();
      if (fetch.mock.calls.length === 1) {
        expect(body).toEqual({
          model: 'fixture',
          input: [{ role: 'user', content: [{ type: 'input_text', text: 'What is the fixture color?' }] }],
          store: true,
          tools: [{
            type: 'function', name: 'fixture_color',
            description: 'Fixed test color; no executor is registered.',
            parameters: { type: 'object', properties: {}, additionalProperties: false },
            strict: false,
          }],
          tool_choice: 'auto', stream: true,
        });
        return reply(first);
      }
      expect(fetch.mock.calls.length).toBe(2);
      expect(body).toEqual({
        model: 'fixture', stream: true, previous_response_id: 'resp_1',
        input: [{ type: 'function_call_output', call_id: 'call_color', output: 'blue' }],
      });
      return reply(second);
    });
    const initial = streamText({
      model: fixtureModel(fetch), prompt: 'What is the fixture color?', maxRetries: 0,
      providerOptions: { openai: { store: true } }, tools: fixtureTools,
    });
    const parts = [];
    for await (const part of initial.fullStream) parts.push(part);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(parts.filter(part => part.type === 'error')).toEqual([]);
    expect(parts.filter(part => part.type === 'tool-call')).toEqual([
      expect.objectContaining({ toolCallId: 'call_color', toolName: 'fixture_color', input: {} }),
    ]);
    expect(parts.filter(part => part.type === 'tool-input-delta').map(part => part.delta)).toEqual(['{','}']);
    expect(await initial.totalUsage).toMatchObject({ inputTokens: 10, outputTokens: 3, totalTokens: 13 });

    // Fixed result supplied by this test, never dynamically executed.
    const continuation = streamText({
      model: fixtureModel(fetch), maxRetries: 0,
      providerOptions: { openai: { previousResponseId: 'resp_1' } },
      messages: [{role:'tool',content:[{type:'tool-result',toolCallId:'call_color',toolName:'fixture_color',output:{type:'text',value:'blue'}}]}],
    });
    const finalParts = [];
    for await (const part of continuation.fullStream) finalParts.push(part);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(finalParts.filter(part=>part.type==='error')).toEqual([]);
    expect(await continuation.text).toBe('Blue.');
    expect(await continuation.totalUsage).toMatchObject({ inputTokens: 15, outputTokens: 2, totalTokens: 17 });
  });

  it('reports a fixed HTTP rejection without retry or continuation', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({
      error: {message:'offline fixture', type:'server_error', param:null, code:'offline'},
    }), {status:503, headers:{'content-type':'application/json'}}));
    const result = streamText({model:fixtureModel(fetch), prompt:'Fixture only', maxRetries:0});
    const parts = [];
    for await (const part of result.fullStream) parts.push(part);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(parts).toContainEqual(expect.objectContaining({type:'error',error:expect.objectContaining({statusCode:503})}));
  });
});
