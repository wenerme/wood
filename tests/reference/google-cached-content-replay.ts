import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/cached-content-list-get.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_cached_content_tests.blood',import.meta.url);
export function renderCachedReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  return `// Generated from fixtures/reference/google/cached-content-list-get.json.
// Regenerate: node tests/reference/google-cached-content-replay.ts
namespace wood.api.google.operations

test "official cached-content SDK fixture binds explicit metadata pages and get" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    let first=prepare_list_cached_contents(client,opts,"v1beta",wood.api.google.cached_content.ListQuery{page_size:.Some(1)})?
    assert first.url==${lit(f.urls[0])} && first.method=="GET" && first.body is .None
    let page1=${lit(JSON.stringify(f.pages[0]))}
    let .Success{value:p,raw}=decode_list_cached_contents(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(page1.clone()).into_vec()}) else {assert false;return}
    let .Set{value:items}=p.cached_contents else {assert false;return}
    let .Set{value:cursor}=p.next_page_token else {assert false;return}
    let .Set{value:usage}=items[0].usage_metadata else {assert false;return}
    assert items[0].name==.Set{value:"cachedContents/fixture-a"} && usage.total_token_count==.Set{value:0}
    assert p.encode()?==page1 && raw.body.into_str()?==page1
    let second=prepare_list_cached_contents(client,opts,"v1beta",wood.api.google.cached_content.ListQuery{page_size:.Some(1),page_token:.Some(cursor.clone())})?
    assert second.url==${lit(f.urls[1])} && second.body is .None
    let page2=${lit(JSON.stringify(f.pages[1]))}
    let .Success{value:q,..}=decode_list_cached_contents(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(page2.clone()).into_vec()}) else {assert false;return}
    assert q.next_page_token is .Unchanged && q.encode()?==page2
    let get=prepare_get_cached_content(client,opts,"v1beta","cachedContents/fixture-a")?
    assert get.url==${lit(f.urls[2])}
    let detail=${lit(JSON.stringify(f.get))}
    let .Success{value:resource,..}=decode_get_cached_content(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(detail.clone()).into_vec()}) else {assert false;return}
    assert resource.encode()?==detail
    // Reuse only the explicit native resource reference; do not create,
    // refresh, infer expiry, perform inference or fetch cached data.
    let .Set{value:model}=resource.model else {assert false;return}
    let .Set{value:name}=resource.name else {assert false;return}
    let input=wood.api.google.generate_content.Request{contents:[wood.api.google.generate_content.Content.new([wood.api.google.generate_content.Part.new_text("Fixture")])],cached_content:.Set{value:name.clone()},extensions:wood.api.wire.Extensions.empty()}
    let declared=prepare_generate_versioned(client,opts,"v1beta",model,input,false)?
    let .Some(body)=declared.body else {assert false;return}
    assert declared.url=="https://fixture.invalid/v1beta/models/fixture:generateContent" && body.into_str()?==r#"{"contents":[{"parts":[{"text":"Fixture"}]}],"cachedContent":"cachedContents/fixture-a"}"#
    let missing=prepare_get_cached_content(client,opts,"v1beta","missing")?
    assert missing.url==${lit(f.urls[3])}
    let denied=${lit(JSON.stringify(f.error))}
    let .HttpError{raw:original,native}=decode_get_cached_content(wood.req.Response{status:404u16,headers:[],body:std.text.into_bytes(denied.clone()).into_vec()}) else {assert false;return}
    let .Some(error)=native else {assert false;return}
    assert error.code()?==404u64 && original.body.into_str()?==denied
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderCachedReplay());
