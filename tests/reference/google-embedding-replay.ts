import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/embedding-workflow.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_embedding_tests.blood',import.meta.url);
export function renderEmbeddingReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  return `// Generated from fixtures/reference/google/embedding-workflow.json.
// Regenerate: node tests/reference/google-embedding-replay.ts
namespace wood.api.google.operations

priv fn fixture_embedding_request(text:str)->wood.api.google.embed_content.Request{
    let content=wood.api.google.generate_content.Content.new([wood.api.google.generate_content.Part.new_text(text)])
    content.role=.Set{value:.User}
    let r=wood.api.google.embed_content.Request.new("models/fixture-embed",content)
    r.task_type=.Set{value:.RetrievalDocument}
    r.title=.Set{value:"Fixture"}
    r.output_dimensionality=.Set{value:2}
    r
}
test "official SDK embedding reference matches native batch including scalar and explicit error" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    opts.query=[.Set{name:"alt",value:"sse"}]
    let many=wood.api.google.embed_content.BatchRequest.new([fixture_embedding_request("alpha"),fixture_embedding_request("β")])
    let one=wood.api.google.embed_content.BatchRequest.new([fixture_embedding_request("alpha")])
    many.validate_sdk_mldev_config_placement()?
    one.validate_sdk_mldev_config_placement()?
    let batch=prepare_batch_embed_versioned(client,opts,"v1beta","fixture-embed",many)?
    let scalar=prepare_batch_embed_versioned(client,opts,"v1beta","models/fixture-embed",one)?
    assert batch.url==${lit(f.endpoint)} && scalar.url==batch.url && batch.method=="POST" && batch.replay==.NonIdempotent
    let .Some(first)=batch.body else {assert false;return}
    let .Some(second)=scalar.body else {assert false;return}
    assert first.into_str()?==${lit(JSON.stringify(f.bodies[0]))}
    assert second.into_str()?==${lit(JSON.stringify(f.bodies[1]))}
    let raw=${lit(JSON.stringify(f.responses[0]))}
    let .Success{value:result,raw:original}=decode_batch_embed(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(raw.clone()).into_vec()}) else {assert false;return}
    let .Set{value:embeddings}=result.embeddings else {assert false;return}
    assert embeddings.len()==2u64
    let .Set{value:vector}=embeddings[0].values else {assert false;return}
    assert vector[0].text=="0.25" && vector[1].text=="-0.125"
    let .Set{value:usage}=result.usage_metadata else {assert false;return}
    let .Set{value:modalities}=usage.prompt_token_details else {assert false;return}
    assert usage.prompt_token_count==.Set{value:4} && modalities[0].modality==.Set{value:"TEXT"} && modalities[0].token_count==.Set{value:4}
    assert result.encode()?==raw && original.body.into_str()?==raw
    let scalar_raw=${lit(JSON.stringify(f.responses[1]))}
    let .Success{value:single,..}=decode_batch_embed(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(scalar_raw.clone()).into_vec()}) else {assert false;return}
    let .Set{value:single_items}=single.embeddings else {assert false;return}
    assert single_items.len()==1u64 && single.encode()?==scalar_raw
    let denied=${lit(JSON.stringify(f.error))}
    let .HttpError{raw:error_raw,native}=decode_batch_embed(wood.req.Response{status:400u16,headers:[],body:std.text.into_bytes(denied.clone()).into_vec()}) else {assert false;return}
    let .Some(error)=native else {assert false;return}
    assert error.code()?==400u64 && error.message()?=="fixture invalid input" && error_raw.body.into_str()?==denied
}
test "documented unary embedding uses singular wire and nested config, separate from SDK convenience" {
    let request=fixture_embedding_request("alpha")
    request.task_type=.Unchanged
    request.title=.Unchanged
    request.output_dimensionality=.Unchanged
    request.embed_content_config=.Set{value:wood.api.google.embed_content.Config{task_type:.Set{value:.RetrievalDocument},title:.Set{value:"Fixture"},output_dimensionality:.Set{value:2},auto_truncate:.Set{value:false}}}
    assert (try request.validate_sdk_mldev_config_placement()).is_err()
    let native=prepare_embed_versioned(wood.req.Client.new("https://fixture.invalid"),wood.req.Options.new(),"v1beta",request)?
    assert native.url==${lit(f.nativeUnary.endpoint)}
    let .Some(body)=native.body else {assert false;return}
    assert body.into_str()?==${lit(JSON.stringify(f.nativeUnary.body))}
    let raw=${lit(JSON.stringify(f.nativeUnary.response))}
    let .Success{value:result,..}=decode_embed(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(raw.clone()).into_vec()}) else {assert false;return}
    assert result.embedding is .Set{..} && result.encode()?==raw
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderEmbeddingReplay());
