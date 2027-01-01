import { createOpenAI } from '@ai-sdk/openai';
import { jsonSchema, streamText, tool } from 'ai';
import { readFileSync } from 'node:fs';
import { fixtureUrl, replayUrl, renderOpenAIReplay } from './openai-replay.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
const endpoint = 'https://offline.example.test/v1/chat/completions';

// Split encoded bytes, not UTF-16 string positions: the provider adapter must
// handle framing and decoding independently of delivery boundaries.
function fragments(events: unknown[], terminal: string): ReadableStream<Uint8Array> {
  const wire = events.map(event => `data: ${JSON.stringify(event)}\r\n\r\n`).join('') + `data: ${terminal}\r\n\r\n`;
  const bytes = new TextEncoder().encode(wire);
  let offset = 0;
  return new ReadableStream({
    pull(controller) {
      if (offset === bytes.length) return controller.close();
      controller.enqueue(bytes.slice(offset, ++offset));
    },
  });
}

function model(fetch: typeof globalThis.fetch) {
  return createOpenAI({ apiKey: 'offline-test-key', baseURL: 'https://offline.example.test/v1', fetch }).chat(fixture.request.model);
}

function tools() {
  return {
    read_temp: tool({
      description: 'Read the temperature',
      inputSchema: jsonSchema<{ city: string }>({
        type: 'object', properties: { city: { type: 'string' } },
        required: ['city'], additionalProperties: false,
      }),
    }),
  };
}

describe('offline OpenAI Chat wire reference (Vercel AI SDK)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', () => { throw new Error('Network forbidden in reference tests'); });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('projects fragmented tool-call arguments and a usage-only chunk', async () => {
    const fetch = vi.fn(async (raw: URL | RequestInfo, init?: RequestInit) => {
      const request = new Request(raw, init);
      expect(request.url).toBe(endpoint);
      expect(request.method).toBe('POST');
      expect(request.headers.get('authorization')).toBe('Bearer offline-test-key');
      expect(request.headers.get('content-type')).toContain('application/json');
      const body = await request.json();
      expect(body).toEqual(fixture.request);
      return new Response(fragments(fixture.events, fixture.terminal), {
        status: 200, headers: { 'content-type': 'text/event-stream' },
      });
    });
    const result = streamText({
      model: model(fetch), prompt: 'Read the temperature.', tools: tools(), toolChoice: 'auto', maxRetries: 0,
    });
    const parts = [];
    for await (const part of result.fullStream) parts.push(part);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(parts.filter(part => part.type === 'error')).toEqual([]);
    expect(parts.filter(part => part.type === 'tool-call')).toEqual([
      expect.objectContaining({toolCallId:fixture.expected.toolCallId, toolName:fixture.expected.toolName, input:fixture.expected.input}),
    ]);
    expect(parts.filter(part => part.type === 'tool-input-delta').map(part => part.delta)).toEqual(fixture.expected.inputDeltas);
    expect(await result.finishReason).toBe(fixture.expected.finishReason);
    expect(await result.totalUsage).toMatchObject({
      inputTokens: fixture.expected.inputTokens,
      outputTokens: fixture.expected.outputTokens,
      totalTokens: fixture.expected.totalTokens,
    });
  });

  it('keeps the native Blood replay synchronized with the neutral fixture', () => {
    expect(readFileSync(replayUrl, 'utf8')).toBe(renderOpenAIReplay());
  });

  it('does not retry an offline HTTP rejection', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({error:{message:'offline fixture',type:'server_error',param:null,code:'offline'}}), {
      status: 503, headers: { 'content-type': 'application/json' },
    }));
    const result = streamText({model:model(fetch), prompt:'Read the temperature.', maxRetries:0});
    const parts = [];
    for await (const part of result.fullStream) parts.push(part);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(parts).toContainEqual(expect.objectContaining({type:'error',error:expect.objectContaining({statusCode:503})}));
  });
});
