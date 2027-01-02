import { readFileSync, writeFileSync } from 'node:fs';
export const fixtureUrl = new URL('../../fixtures/reference/google/generate-tool-stream.json', import.meta.url);
export const replayUrl = new URL('../../pkg/api/google/operations/reference_generate_tests.blood', import.meta.url);
export function renderGoogleReplay(): string {
  const f = JSON.parse(readFileSync(fixtureUrl, 'utf8'));
  const lit = (v: unknown) => JSON.stringify(v);
  const bodies = f.bodies.map((v: unknown) => lit(JSON.stringify(v))).join(',');
  const events = f.events.map((v: unknown) => lit('data: '+JSON.stringify(v)+'\r\n\r\n')).join(',');
  return `// Generated from fixtures/reference/google/generate-tool-stream.json.
// Regenerate: node tests/reference/google-replay.ts
namespace wood.api.google.operations

test "pinned Google SDK fixture binds both native request bodies and decodes stream observations" {
    let bodies=[${bodies}]
    let events=[${events}]
    for i in 0u64..2u64{
        let request=wood.api.google.generate_content.Request.decode(bodies[i])?
        let prepared=prepare_generate(wood.req.Client.new("https://fixture.invalid/v1beta"),wood.req.Options.new(),"models/fixture",request,true)?
        assert prepared.url==${lit(f.endpoint)} && prepared.method==${lit(f.method)}
        let .Some(body)=prepared.body else {assert false;return}
        assert body.into_str()?==bodies[i]
        let reader=GenerateStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},GenerateStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:8192,max_frames:2})?
        let wire=std.text.into_bytes(events[i].clone())
        let seen=0u64
        for byte in wire.view_of(){
            let step=reader.push_one([byte])?
            if step.frame is .Some(.Chunk{value,..}){
                seen=seen+1u64
                let .Set{value:candidates}=value.candidates else {assert false;return}
                let .Set{value:content}=candidates[0].content else {assert false;return}
                let .Set{value:parts}=content.parts else {assert false;return}
                let .Set{value:usage}=value.usage_metadata else {assert false;return}
                assert candidates[0].finish_reason==.Set{value:"STOP"}
                if i==0u64{
                    let .Set{value:call}=parts[0].function_call else {assert false;return}
                    let .Set{value:args}=call.args else {assert false;return}
                    assert call.name==${lit(f.normalized.toolName)} && args.encode()==${lit(JSON.stringify(f.normalized.input))} && call.id is .Unchanged
                    assert usage.prompt_token_count==.Set{value:3} && usage.candidates_token_count==.Set{value:2} && usage.total_token_count==.Set{value:5}
                }else{
                    assert parts[0].text==.Set{value:${lit(f.native.finalText)}}
                    assert usage.prompt_token_count==.Set{value:8} && usage.candidates_token_count==.Set{value:1} && usage.total_token_count==.Set{value:9}
                }
            }
        }
        assert seen==1u64 && reader.finish()?.responses==1u64
    }
}
`;
}
if (import.meta.main) writeFileSync(replayUrl, renderGoogleReplay());
