import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/generate-tool-stream.json',import.meta.url);
export const genmsgReplayUrl=new URL('../../pkg/api/genmsg/adapter/google/reference_usage_tests.blood',import.meta.url);
export function renderGoogleGenmsgReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  return `// Generated from fixtures/reference/google/generate-tool-stream.json.
// Regenerate: node tests/reference/google-genmsg-replay.ts
namespace wood.api.genmsg.adapter.google

test "Google normalized SDK fixture corroborates usage without synthesizing native tool identity" {
    let raw=${lit(JSON.stringify(f.events[0]))}
    let projected=generate_content_response(wood.api.google.decode_generate_content_response(raw)?)?
    let .Set{value:u}=projected.usage else {assert false;return}
    assert u.input_tokens==.Set{value:${f.normalized.inputTokens}}
    assert u.output_tokens==.Set{value:${f.normalized.outputTokens}}
    assert u.total_tokens==.Set{value:${f.normalized.totalTokens}}
    assert projected.output[0].finish_reason==.Set{value:${lit(f.normalized.rawFinishReason)}}
    let .Message{message}=projected.output[0].items[0] else {assert false;return}
    let .Set{value:parts}=message.content else {assert false;return}
    let .Opaque{raw:part,..}=parts[0] else {assert false;return}
    assert wood.api.wire.required_string(wood.api.wire.required(part,"functionCall")?,"name")?==${lit(f.normalized.toolName)}
    assert projected.notes[1].path=="/candidates/0/content/parts/0"
    assert projected.notes[1].reason.contains("no usable ID")
    assert projected.source.wire.encode()==raw
    let raw2=${lit(JSON.stringify(f.events[1]))}
    let last=generate_content_response(wood.api.google.decode_generate_content_response(raw2)?)?
    let .Set{value:usage}=last.usage else {assert false;return}
    assert usage.input_tokens==.Set{value:${f.events[1].usageMetadata.promptTokenCount}}
    assert usage.output_tokens==.Set{value:${f.events[1].usageMetadata.candidatesTokenCount}}
    assert usage.total_tokens==.Set{value:${f.events[1].usageMetadata.totalTokenCount}}
    assert last.source.wire.encode()==raw2
    let full=generate_content_response(wood.api.google.decode_generate_content_response(${lit(JSON.stringify(f.accounting.raw))})?)?
    let .Set{value:accounting}=full.usage else {assert false;return}
    assert accounting.input_tokens==.Set{value:${f.accounting.expected.inputTokens}}
    assert accounting.output_tokens==.Set{value:${f.accounting.expected.outputTokens}}
    assert accounting.total_tokens==.Set{value:${f.accounting.expected.totalTokens}}
}
`;
}
if(import.meta.main)writeFileSync(genmsgReplayUrl,renderGoogleGenmsgReplay());
