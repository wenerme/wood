import { readFileSync, writeFileSync } from 'node:fs';

export const fixtureUrl = new URL('../../fixtures/reference/openai/chat-tool-stream.json', import.meta.url);
export const replayUrl = new URL('../../pkg/api/genmsg/adapter/openai/reference_chat_tests.blood', import.meta.url);

// JSON is the authoritative, language-neutral offline case. Generate only
// fixture literals into a cap-free native test, not a second codec implementation.
export function renderOpenAIReplay(): string {
  const fixture = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
  const expected = fixture.expected;
  const literal = (value: unknown) => JSON.stringify(value);
  const frames = [...fixture.events.map((event: unknown) => JSON.stringify(event)), fixture.terminal]
    .map(event => `    doc.push(${literal(`data: ${event}\r\n\r\n`)})`).join('\n');
  return `// Generated from fixtures/reference/openai/chat-tool-stream.json.
// Regenerate: node tests/reference/openai-replay.ts
namespace wood.api.genmsg.adapter.openai

test "offline SDK reference fixture assembles a Unicode tool call and usage" {
    let decoder = wood.sse.Decoder.new(4096, 4096)
    let doc = ""
${frames}
    let frames = Vec.new<ChatFrame>()
    let bytes = std.text.into_bytes(move doc)
    for byte in bytes.view_of() {
        for frame in decoder.push([byte])? { frames.push(chat_sse(frame)?) }
    }
    decoder.finish()
    let result = collect_chat(move frames)?
    assert result.frames.len() == ${fixture.events.length + 1}
    assert result.output.len() == 1
    assert result.output[0].choice_index == .Some(0)
    assert result.output[0].finish_reason == .Set { value: ${literal(expected.nativeFinishReason)} }
    let .ToolCall { call } = result.output[0].items[1] else { assert false; return }
    assert call.call_id == ${literal(expected.toolCallId)}
    assert call.name == ${literal(expected.toolName)}
    assert call.arguments == ${literal(JSON.stringify(expected.input))}
    let .Set { value: usage } = result.usage else { assert false; return }
    assert usage.input_tokens == .Set { value: ${expected.inputTokens} }
    assert usage.output_tokens == .Set { value: ${expected.outputTokens} }
    assert usage.total_tokens == .Set { value: ${expected.totalTokens} }
}
`;
}

if (import.meta.main) writeFileSync(replayUrl, renderOpenAIReplay());
