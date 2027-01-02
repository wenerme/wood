import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/models-list-get.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_models_tests.blood',import.meta.url);
export function renderModelsReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  return `// Generated from fixtures/reference/google/models-list-get.json.
// Regenerate: node tests/reference/google-models-replay.ts
namespace wood.api.google.operations

test "independent SDK Models fixture matches typed native pages and explicit get" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    let request=prepare_list_models(client,opts,"v1beta",wood.api.google.models.ListQuery{page_size:.Some(1)})?
    assert request.url==${lit(f.urls[0])} && request.method=="GET" && request.body is .None
    let page1=${lit(JSON.stringify(f.pages[0]))}
    let .Success{value:first,raw}=decode_list_models(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(page1.clone()).into_vec()}) else {assert false;return}
    let .Set{value:models}=first.models else {assert false;return}
    let .Set{value:token}=first.next_page_token else {assert false;return}
    assert models.len()==1u64 && token==${lit(f.pages[0].nextPageToken)}
    assert models[0].name==.Set{value:"models/fixture-1"} && models[0].base_model_id==.Set{value:"fixture"}
    assert models[0].thinking==.Set{value:false} && models[0].output_token_limit==.Set{value:0}
    let .Set{value:methods}=models[0].supported_generation_methods else {assert false;return}
    assert methods==["generateContent","futureMethod"]
    assert first.encode()?==page1 && raw.body.into_str()?==page1
    let next=prepare_list_models(client,opts,"v1beta",wood.api.google.models.ListQuery{page_size:.Some(1),page_token:.Some(token.clone())})?
    assert next.url==${lit(f.urls[1])} && next.body is .None
    let page2=${lit(JSON.stringify(f.pages[1]))}
    let .Success{value:second,..}=decode_list_models(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(page2.clone()).into_vec()}) else {assert false;return}
    let .Set{value:entries}=second.models else {assert false;return}
    assert entries[0].name==.Set{value:"models/fixture-2"} && second.next_page_token is .Unchanged && second.encode()?==page2
    let get=prepare_get_model(client,opts,"v1beta","fixture-1")?
    assert get.url==${lit(f.urls[2])} && get.body is .None
    let detail=${lit(JSON.stringify(f.get))}
    let .Success{value:model,..}=decode_get_model(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(detail.clone()).into_vec()}) else {assert false;return}
    model.validate_required()?
    assert model.encode()?==detail
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderModelsReplay());
