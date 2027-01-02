import {readFileSync,writeFileSync} from 'node:fs';
export const fixtureUrl=new URL('../../fixtures/reference/google/interactions-declaration.json',import.meta.url);
export const replayUrl=new URL('../../pkg/api/google/operations/reference_interactions_tests.blood',import.meta.url);
export function renderInteractionsReplay():string{
 const f=JSON.parse(readFileSync(fixtureUrl,'utf8'));const lit=(x:unknown)=>JSON.stringify(x);
 return `// Generated from fixtures/reference/google/interactions-declaration.json.
// Regenerate: node tests/reference/google-interactions-replay.ts
namespace wood.api.google.operations

test "independent Interactions SDK fixture binds unary request and typed observable response" {
    let client=wood.req.Client.new("https://fixture.invalid")
    let opts=wood.req.Options.new()
    let body=wood.api.google.interactions.CreateBody.decode(${lit(JSON.stringify(f.create.body))})?
    let create=prepare_interaction_create(client,opts,"v1beta",body)?
    assert create.url==${lit(f.create.url)} && create.method==${lit(f.create.method)}
    let .Some(bytes)=create.body else {assert false;return}
    assert bytes.into_str()?==${lit(JSON.stringify(f.create.body))}
    let get=prepare_interaction_get(client,opts,"v1beta","fixture",GetInteractionQuery{include_input:.Some(false),stream:.Some(false)})?
    assert get.url==${lit(f.get.url)} && get.method=="GET" && get.body is .None
    let response=wood.api.google.interactions.Interaction.decode(${lit(JSON.stringify(f.resource))})?
    let .Set{value:usage}=response.usage else {assert false;return}
    let .Set{value:steps}=response.steps else {assert false;return}
    assert response.status is .Completed && usage.total_tokens==.Set{value:5}
    assert steps[0] is .ModelOutput{..}
    assert response.extensions.wire().encode()=="{}"
}
`;
}
if(import.meta.main)writeFileSync(replayUrl,renderInteractionsReplay());
