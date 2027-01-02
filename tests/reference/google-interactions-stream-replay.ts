import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/interactions-tool-stream.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_interactions_stream_tests.blood',import.meta.url);
export function renderInteractionsStreamReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  const sse=(events:unknown[])=>events.map(event=>'data: '+JSON.stringify(event)+'\r\n\r\n').join('')+'data: [DONE]\r\n\r\n';
  return `// Generated from fixtures/reference/google/interactions-tool-stream.json.
// Regenerate: node tests/reference/google-interactions-stream-replay.ts
namespace wood.api.google.operations

priv fn reference_interaction_reader()->InteractionStreamReader fails {InteractionStreamError}{
    InteractionStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},InteractionStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:16384,max_frames:16})?
}
test "independent SDK tool stream uses typed native call/result linkage and explicit continuation" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    let model=wood.api.google.interactions.CreateModelRequest.decode(${lit(JSON.stringify(f.bodies[0]))})?
    let first=prepare_interaction_create(client,opts,"v1beta",.Model{value:model.clone()})?
    assert first.url==${lit(f.endpoint)} && first.method==${lit(f.method)} && first.response_format==.Stream
    let accept_ok=false
    let content_ok=false
    for h in first.headers{
        if h.name=="accept"{accept_ok=h.value=="text/event-stream"}
        if h.name=="content-type"{content_ok=h.value=="application/json"}
    }
    assert accept_ok && content_ok
    let .Some(bytes)=first.body else {assert false;return}
    assert bytes.into_str()?==${lit(JSON.stringify(f.bodies[0]))}
    let reader=reference_interaction_reader()?
    let call_id=""
    let source_id=""
    let wire=std.text.into_bytes(${lit(sse(f.events[0]))})
    for byte in wire.view_of(){
        let step=reader.push_one([byte])?
        assert step.consumed==1u64
        // CR terminates the blank line; its final LF remains unconsumed at [DONE].
        if step.frame is .Some(.Done{..}){break}
        if step.frame is .Some(.Event{value,..}){
            match value{
                .StepStart{value:started}=>{
                    let .FunctionCall{value:call}=started.step else {assert false;return}
                    assert call.name=="fixture_color" && call.arguments.encode()==r#"{"kind":"fixture"}"#
                    call_id=call.id.clone()
                },
                .Completed{value:completed}=>{
                    assert completed.interaction.status is .RequiresAction
                    let .Set{value:usage}=completed.interaction.usage else {assert false;return}
                    assert usage.total_tokens==.Set{value:5}
                    source_id=completed.interaction.id.clone()
                },
                _=>{}
            }
        }
    }
    let summary=reader.finish()?
    assert summary.events==4u64 && summary.frames==5u64 && summary.completion_events==1u64 && summary.bytes+1u64==wire.len()
    assert call_id=="call_fixture" && source_id=="fixture-first"
    // Fixed result data, no tool executor or implicit network continuation.
    model.previous_interaction_id=.Set{value:source_id}
    model.input=.Set{value:.Steps{value:[.FunctionResult{value:wood.api.google.interactions.FunctionResult.new(call_id,.Text{value:"blue"})}]}}
    let second=prepare_interaction_create(client,opts,"v1beta",.Model{value:model.clone()})?
    assert second.url==first.url && second.method=="POST"
    let .Some(result)=second.body else {assert false;return}
    assert result.into_str()?==${lit(JSON.stringify(f.bodies[1]))}
    let next=reference_interaction_reader()?
    let got_text=false
    let got_completed=false
    let wire2=std.text.into_bytes(${lit(sse(f.events[1]))})
    for byte in wire2.view_of(){
        let step=next.push_one([byte])?
        assert step.consumed==1u64
        // CR terminates the blank line; its final LF remains unconsumed at [DONE].
        if step.frame is .Some(.Done{..}){break}
        if step.frame is .Some(.Event{value,..}){
            match value{
                .StepDelta{value:change}=>{
                    let .Text{text,..}=change.delta else {assert false;return}
                    assert text=="蓝 Blue."
                    got_text=true
                },
                .Completed{value:completed}=>{
                    assert completed.interaction.id=="fixture-next" && completed.interaction.status is .Completed
                    let .Set{value:usage}=completed.interaction.usage else {assert false;return}
                    assert usage.total_tokens==.Set{value:9}
                    got_completed=true
                },
                _=>{}
            }
        }
    }
    let summary2=next.finish()?
    assert got_text && got_completed && summary2.events==5u64 && summary2.frames==6u64 && summary2.completion_events==1u64 && summary2.bytes+1u64==wire2.len()
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderInteractionsStreamReplay());
