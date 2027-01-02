import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/files-list-get.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_files_tests.blood',import.meta.url);
export function renderFilesReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v);
  return `// Generated from fixtures/reference/google/files-list-get.json.
// Regenerate: node tests/reference/google-files-replay.ts
namespace wood.api.google.operations

test "independent official SDK Files fixture binds native metadata page and get without file transfer" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    let request=prepare_list_files(client,opts,"v1beta",wood.api.google.files.ListQuery{page_size:.Some(1)})?
    assert request.url==${lit(f.urls[0])} && request.method=="GET" && request.body is .None
    let page1=${lit(JSON.stringify(f.pages[0]))}
    let .Success{value:first,raw}=decode_list_files(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(page1.clone()).into_vec()}) else {assert false;return}
    let .Set{value:files}=first.files else {assert false;return}
    let .Set{value:token}=first.next_page_token else {assert false;return}
    assert files.len()==1u64 && token=="next-file"
    assert files[0].size_bytes==.Set{value:"9007199254740993"} && files[0].download_uri is .Clear
    assert files[0].state is .Set{value:.Active} && files[0].source is .Set{value:.Uploaded}
    let .Set{value:video}=files[0].video_metadata else {assert false;return}
    assert video.video_duration==.Set{value:"1.230s"} && first.encode()?==page1 && raw.body.into_str()?==page1
    let next=prepare_list_files(client,opts,"v1beta",wood.api.google.files.ListQuery{page_size:.Some(1),page_token:.Some(token.clone())})?
    assert next.url==${lit(f.urls[1])} && next.body is .None
    let page2=${lit(JSON.stringify(f.pages[1]))}
    let .Success{value:second,..}=decode_list_files(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(page2.clone()).into_vec()}) else {assert false;return}
    let .Set{value:entries}=second.files else {assert false;return}
    let .Set{value:status}=entries[0].error else {assert false;return}
    assert entries[0].state is .Set{value:.Failed} && status.code==.Set{value:3}
    assert second.next_page_token is .Unchanged && second.encode()?==page2
    let get=prepare_get_file(client,opts,"v1beta","files/fixture-1")?
    assert get.url==${lit(f.urls[2])} && get.body is .None
    let detail=${lit(JSON.stringify(f.get))}
    let .Success{value:file,..}=decode_get_file(wood.req.Response{status:200u16,headers:[],body:std.text.into_bytes(detail.clone()).into_vec()}) else {assert false;return}
    assert file.encode()?==detail
    let missing=prepare_get_file(client,opts,"v1beta","missing")?
    assert missing.url==${lit(f.urls[3])}
    let denied=${lit(JSON.stringify(f.error))}
    let .HttpError{raw:original,native}=decode_get_file(wood.req.Response{status:404u16,headers:[],body:std.text.into_bytes(denied.clone()).into_vec()}) else {assert false;return}
    let .Some(error)=native else {assert false;return}
    assert error.code()?==404u64 && original.body.into_str()?==denied
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderFilesReplay());
