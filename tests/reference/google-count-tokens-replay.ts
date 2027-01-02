import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/count-tokens-workflow.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_count_tokens_tests.blood',import.meta.url);
export function renderCountTokensReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  return `// Generated from fixtures/reference/google/count-tokens-workflow.json.
// Regenerate: node tests/reference/google-count-tokens-replay.ts
namespace wood.api.google.operations

priv fn count_reference_content(text:str,role:wood.api.google.ContentRole)->wood.api.google.generate_content.Content{
    let c=wood.api.google.generate_content.Content.new([wood.api.google.generate_content.Part.new_text(text)])
    c.role=.Set{value:role.clone()}
    c
}
test "pinned CountTokens SDK direct and ordered history preserve native count details" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    opts.query=[.Set{name:"alt",value:"sse"}]
    let direct=wood.api.google.count_tokens.Request.for_contents([count_reference_content("计数 fixture",.User)])
    let history=wood.api.google.count_tokens.Request.for_contents([count_reference_content("First",.User),count_reference_content("Reply",.Model),count_reference_content("Next",.User)])
    let first=prepare_count_tokens_versioned(client,opts,"v1beta","fixture-count",direct)?
    let second=prepare_count_tokens_versioned(client,opts,"v1beta","models/fixture-count",history)?
    assert first.url==${lit(f.endpoint)} && second.url==first.url && first.method=="POST" && first.replay==.Unknown
    let .Some(a)=first.body else {assert false;return}
    let .Some(b)=second.body else {assert false;return}
    assert a.into_str()?==${lit(JSON.stringify(f.bodies[0]))}
    assert b.into_str()?==${lit(JSON.stringify(f.bodies[1]))}
    let raw1=${lit(JSON.stringify(f.responses[0]))}
    let .Success{value:one,..}=decode_count_tokens(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(raw1.clone()).into_vec()}) else {assert false;return}
    let .Set{value:detail}=one.prompt_tokens_details else {assert false;return}
    assert one.total_tokens==.Set{value:0} && one.cached_content_token_count==.Set{value:0}
    assert detail[0].modality==.Set{value:"TEXT"} && detail[0].token_count==.Set{value:0}
    assert one.encode()?==raw1
    let raw2=${lit(JSON.stringify(f.responses[1]))}
    let .Success{value:two,raw}=decode_count_tokens(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(raw2.clone()).into_vec()}) else {assert false;return}
    let .Set{value:cache}=two.cache_tokens_details else {assert false;return}
    assert two.total_tokens==.Set{value:7} && two.cached_content_token_count==.Set{value:2} && cache[0].token_count==.Set{value:2}
    assert two.encode()?==raw2 && raw.body.into_str()?==raw2
    let bad=${lit(JSON.stringify(f.error))}
    let .HttpError{raw:denied,native}=decode_count_tokens(wood.req.Response{status:400u16,headers:[],body:std.text.into_bytes(bad.clone()).into_vec()}) else {assert false;return}
    let .Some(e)=native else {assert false;return}
    assert e.code()?==400u64 && e.message()?=="fixture invalid" && denied.body.into_str()?==bad
}
test "nested native generation request reuses typed system and tool definitions, not SDK root config" {
    let content=count_reference_content("计数 fixture",.User)
    let instruction=wood.api.google.generate_content.Content.new([wood.api.google.generate_content.Part.new_text("Fixture instruction")])
    let definition=wood.api.google.generate_content.FunctionDeclaration.new("fixture_color")
    definition.description=.Set{value:"Fixture only"}
    definition.parameters_json_schema=.Set{value:wood.api.wire.parse_object(r#"{"type":"object"}"#)?}
    let tool=wood.api.google.generate_content.Tool.functions([definition])
    let request=wood.api.google.generate_content.Request{contents:[content],system_instruction:.Set{value:instruction},tools:.Set{value:[tool]},extensions:wood.api.wire.Extensions.empty()}
    let nested=wood.api.google.count_tokens.Request.for_generate(wood.api.google.count_tokens.GenerateRequest.new("models/fixture-count",request))
    let prepared=prepare_count_tokens_versioned(wood.req.Client.new("https://fixture.invalid"),wood.req.Options.new(),"v1beta","fixture-count",nested)?
    assert prepared.url==${lit(f.endpoint)}
    let .Some(body)=prepared.body else {assert false;return}
    assert body.into_str()?==${lit(JSON.stringify(f.nativeNested.body))}
    let reply=${lit(JSON.stringify(f.nativeNested.response))}
    let .Success{value:result,..}=decode_count_tokens(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(reply.clone()).into_vec()}) else {assert false;return}
    assert result.total_tokens==.Set{value:9} && result.encode()?==reply
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderCountTokensReplay());
