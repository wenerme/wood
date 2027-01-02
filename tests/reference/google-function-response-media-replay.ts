import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/function-response-media.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_function_media_tests.blood',import.meta.url);
export function renderFunctionMediaReplay():string{
  const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));
  const lit=(v:unknown)=>JSON.stringify(v).replaceAll('$',()=> '$$');
  const sse='data: '+JSON.stringify(f.event)+'\r\n\r\n';
  return `// Generated from fixtures/reference/google/function-response-media.json.
// Regenerate: node tests/reference/google-function-response-media-replay.ts
namespace wood.api.google.operations

test "SDK media function result fixture supports typed native multipart construction" {
    let request=wood.api.google.generate_content.Request.decode(${lit(JSON.stringify(f.body))})?
    let user=request.contents[2].clone()
    let .Set{value:parts}=user.parts else {assert false;return}
    let .Set{value:result}=parts[0].function_response else {assert false;return}
    let typed=result.clone()
    let .Set{value:media}=typed.parts else {assert false;return}
    assert media.len()==2u64
    let .Set{value:metadata}=media[1].document_metadata else {assert false;return}
    assert metadata.start_page==.Set{value:1}
    let .Set{value:document}=media[1].file_data else {assert false;return}
    assert document.file_uri=="https://fixture.invalid/document"
    // Replace the documented nested fields via the typed public API.
    // These are fixed metadata strings, not file bytes read or downloaded.
    let first=wood.api.google.generate_content.FunctionResponsePart{
        inline_data:.Set{value:wood.api.google.generate_content.Blob{
            data:.Set{value:"AA=="},display_name:.Set{value:"fixture-inline"},mime_type:.Set{value:"image/png"},
            extensions:wood.api.wire.Extensions.from_object(wood.api.wire.parse_object(r#"{"future":false}"#)?,[])?}},
        media_resolution:.Set{value:wood.api.google.generate_content.PartMediaResolution{level:.Set{value:"MEDIA_RESOLUTION_LOW"},num_tokens:.Set{value:0}}}
    }
    let second=wood.api.google.generate_content.FunctionResponsePart{
        file_data:.Set{value:wood.api.google.generate_content.FileData{file_uri:"https://fixture.invalid/document",display_name:.Set{value:"fixture-document"},mime_type:.Set{value:"application/pdf"},extensions:wood.api.wire.Extensions.empty()}},
        document_metadata:.Set{value:wood.api.google.generate_content.DocumentMetadata{start_page:.Set{value:1},end_page:.Set{value:2},content_layers:.Set{value:["PAGE_TEXT","FUTURE_LAYER"]}}},
        extensions:wood.api.wire.Extensions.from_object(wood.api.wire.parse_object(r#"{"futurePart":{"fixture":true}}"#)?,[])?
    }
    first.validate_known_data()?
    second.validate_known_data()?
    typed.parts=.Set{value:[first,second]}
    let rebuilt=wood.api.google.generate_content.Content.new([wood.api.google.generate_content.Part{function_response:.Set{value:typed},extensions:wood.api.wire.Extensions.empty()}])
    rebuilt.role=.Set{value:.User}
    request.contents[2]=rebuilt
    let prepared=prepare_generate_versioned(wood.req.Client.new("https://fixture.invalid"),wood.req.Options.new(),"v1beta","fixture",request,true)?
    assert prepared.url==${lit(f.endpoint)}
    let .Some(body)=prepared.body else {assert false;return}
    assert body.into_str()?==${lit(JSON.stringify(f.body))}
    let reader=GenerateStreamReader.new(wood.req.ResponseHead{status:200u16,headers:[wood.req.Field{name:"content-type",value:"text/event-stream"}]},GenerateStreamLimits{max_line_bytes:4096,max_event_bytes:4096,max_stream_bytes:8192,max_frames:2})?
    let wire=std.text.into_bytes(${lit(sse)})
    let seen=false
    for byte in wire.view_of(){
        let step=reader.push_one([byte])?
        if step.frame is .Some(.Chunk{value,..}){
            let .Set{value:candidates}=value.candidates else {assert false;return}
            let .Set{value:content}=candidates[0].content else {assert false;return}
            let .Set{value:response_parts}=content.parts else {assert false;return}
            assert response_parts[0].text==.Set{value:"Fixture acknowledged."}
            let .Set{value:usage}=value.usage_metadata else {assert false;return}
            assert usage.total_token_count==.Set{value:10}
            seen=true
        }
    }
    assert seen && reader.finish()?.responses==1u64
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderFunctionMediaReplay());
