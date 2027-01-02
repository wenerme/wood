import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/generate-parallel-call-stream.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_parallel_calls_tests.blood',import.meta.url);
export function renderParallelReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  const sse=(events:unknown[])=>events.map(event=>'data: '+JSON.stringify(event)+'\r\n\r\n').join('');
  return `// Generated from fixtures/reference/google/generate-parallel-call-stream.json.
// Regenerate: node tests/reference/google-parallel-call-replay.ts
namespace wood.api.google.operations

test "parallel native call observations preserve identity and explicit caller result continuation" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    let request=wood.api.google.generate_content.Request.decode(${lit(JSON.stringify(f.body))})?
    let initial=prepare_generate_versioned(client,opts,"v1beta","fixture",request,true)?
    assert initial.url==${lit(f.endpoint)} && initial.method=="POST"
    let .Some(body)=initial.body else {assert false;return}
    assert body.into_str()?==${lit(JSON.stringify(f.body))}
    let reader=GenerateStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},GenerateStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:8192,max_frames:4})?
    let collector=wood.api.google.generate_content.PartCollector.new(wood.api.google.generate_content.PartCollectLimits{max_chunks:4,max_choices:1,max_parts:8,max_part_bytes:2048})?
    let wire=std.text.into_bytes(${lit(sse(f.events))})
    for byte in wire.view_of(){
        let step=reader.push_one([byte])?
        assert step.consumed==1u64
        if step.frame is .Some(.Chunk{value,..}){collector.push(value)?}
    }
    assert reader.finish()?.responses==3u64
    let result=collector.finish()?
    assert result.choices.len()==1u64 && result.choices[0].finish_reason==.Set{value:"STOP"} && result.parts.len()==3u64
    assert result.parts[0].part.text==.Set{value:${lit(f.expected.text)}}
    let .Complete{call:a}=result.parts[1].part.function_observation() else {assert false;return}
    let .Complete{call:b}=result.parts[2].part.function_observation() else {assert false;return}
    assert a.name=="fixture_color" && a.id==.Set{value:"call-color"} && b.name=="fixture_size" && b.id is .Unchanged
    let .Set{value:a_args}=a.args else {assert false;return}
    let .Set{value:b_args}=b.args else {assert false;return}
    assert a_args.encode()==r#"{"kind":"fixture"}"# && b_args.encode()==r#"{"unit":"fixture"}"#
    let .Set{value:usage}=result.usage_metadata else {assert false;return}
    assert usage.prompt_token_count==.Set{value:5} && usage.candidates_token_count==.Set{value:3} && usage.total_token_count==.Set{value:8}
    let model_parts=Vec.new<wood.api.google.generate_content.Part>()
    for observed in result.parts{model_parts.push(observed.part.clone())}
    let model_content=wood.api.google.generate_content.Content.new(model_parts)
    model_content.role=.Set{value:.Model}
    // These results are fixed fixture data, not outputs from executing calls.
    let response_a=wood.api.google.generate_content.FunctionResponse{name:a.name.clone(),response:wood.api.wire.parse_object(r#"{"color":"blue"}"#)?,id:a.id.clone(),extensions:wood.api.wire.Extensions.empty()}
    let response_b=wood.api.google.generate_content.FunctionResponse{name:b.name.clone(),response:wood.api.wire.parse_object(r#"{"size":"small"}"#)?,id:b.id.clone(),extensions:wood.api.wire.Extensions.empty()}
    let user_content=wood.api.google.generate_content.Content.new([
        wood.api.google.generate_content.Part{function_response:.Set{value:response_a},extensions:wood.api.wire.Extensions.empty()},
        wood.api.google.generate_content.Part{function_response:.Set{value:response_b},extensions:wood.api.wire.Extensions.empty()}
    ])
    user_content.role=.Set{value:.User}
    request.contents.push(model_content)
    request.contents.push(user_content)
    let next=prepare_generate_versioned(client,opts,"v1beta","fixture",request,true)?
    let .Some(continuation)=next.body else {assert false;return}
    assert continuation.into_str()?==${lit(JSON.stringify(f.continuation.body))}
    let final_reader=GenerateStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},GenerateStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:8192,max_frames:2})?
    let final_collector=wood.api.google.generate_content.PartCollector.new(wood.api.google.generate_content.PartCollectLimits{max_chunks:2,max_choices:1,max_parts:4,max_part_bytes:1024})?
    let final_wire=std.text.into_bytes(${lit(sse(f.continuation.events))})
    for byte in final_wire.view_of(){
        let step=final_reader.push_one([byte])?
        if step.frame is .Some(.Chunk{value,..}){final_collector.push(value)?}
    }
    assert final_reader.finish()?.responses==1u64
    let completed=final_collector.finish()?
    assert completed.parts[0].part.text==.Set{value:"Done."} && completed.choices[0].finish_reason==.Set{value:"STOP"}
    let .Set{value:final_usage}=completed.usage_metadata else {assert false;return}
    assert final_usage.total_token_count==.Set{value:11}
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderParallelReplay());
