import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/generate-multichunk.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_multichunk_tests.blood',import.meta.url);
export function renderMultichunkReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  const sse=f.events.map((v:unknown)=>'data: '+JSON.stringify(v)+'\r\n\r\n').join('');
  const partial='data: '+JSON.stringify(f.events[0])+'\r\n\r\n';
  return `// Generated from fixtures/reference/google/generate-multichunk.json.
// Regenerate: node tests/reference/google-multichunk-replay.ts
namespace wood.api.google.operations

test "SDK multi-frame text and cumulative usage fixture matches bounded native semantic collection" {
    let reader=GenerateStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},GenerateStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:8192,max_frames:4})?
    let collector=wood.api.google.generate_content.TextCollector.new(wood.api.google.generate_content.TextCollectLimits{max_chunks:4,max_choices:1,max_text_bytes:64})?
    let wire=std.text.into_bytes(${lit(sse)})
    for byte in wire.view_of(){
        let step=reader.push_one([byte])?
        assert step.consumed==1u64
        if step.frame is .Some(.Chunk{value,..}){collector.push(value)?}
    }
    assert reader.finish()?.responses==3u64
    let result=collector.finish()?
    assert result.choices.len()==1u64 && result.choices[0].text==${lit(f.expected.text)}
    assert result.choices[0].finish_reason==.Set{value:${lit(f.expected.rawFinishReason)}}
    let .Set{value:usage}=result.usage_metadata else {assert false;return}
    assert usage.prompt_token_count==.Set{value:${f.expected.inputTokens}} && usage.candidates_token_count==.Set{value:${f.expected.outputTokens}} && usage.total_token_count==.Set{value:${f.expected.totalTokens}}
}
test "complete transport EOF without candidate finish remains partial as in SDK reference" {
    let reader=GenerateStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},GenerateStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:8192,max_frames:4})?
    let collector=wood.api.google.generate_content.TextCollector.new(wood.api.google.generate_content.TextCollectLimits{max_chunks:4,max_choices:1,max_text_bytes:64})?
    let wire=std.text.into_bytes(${lit(partial)})
    for byte in wire.view_of(){
        let step=reader.push_one([byte])?
        if step.frame is .Some(.Chunk{value,..}){collector.push(value)?}
    }
    assert reader.finish()?.responses==1u64
    assert (try collector.finish()) is .Err(.MissingFinish)
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderMultichunkReplay());
