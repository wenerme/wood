#!/bin/sh
# Optional differential check only. Wood's Blood CI does not need Node or Wode.
set -eu
fixtures=$(cd "${1:?usage: verify-wode-reference.sh path/to/fixtures}" && pwd)
revision=52f5cf44b9e2b878b0b4bd46f87144e06a2a8e0d
zod_version=4.6.7
zod_integrity='sha512-g8W2D2kU6a8untc053fX1uVBKzM7yqAxW/3zwk83+6RyF2+SKOuV+c0wBDhUwzV1PaGapmZH+rmcUzPf+3CGwg=='
work=$(mktemp -d "${TMPDIR:-/tmp}/wood-wode-reference.XXXXXX")
trap 'rm -rf -- "$work"' EXIT HUP INT TERM
export GIT_TERMINAL_PROMPT=0
# Fetch the immutable commit, not whatever happens to be default today.
git init -q "$work/wode"
git -C "$work/wode" remote add origin https://github.com/wenerme/wode.git
git -C "$work/wode" -c protocol.version=2 fetch -q --depth=1 --filter=blob:none origin "$revision"
git -C "$work/wode" sparse-checkout set packages/wener-client/src/api/openai-chat-completions/schema packages/wener-client/src/api/openai-responses/schema
git -C "$work/wode" checkout -q --detach FETCH_HEAD
[ "$(git -C "$work/wode" rev-parse HEAD)" = "$revision" ]
mkdir "$work/check"
cd "$work/check"
cp "$work/wode/packages/wener-client/src/api/openai-chat-completions/schema/OpenAIChatCompletionsSchema.ts" .
cp "$work/wode/packages/wener-client/src/api/openai-responses/schema/OpenAIResponsesSchema.ts" .
cp "$work/wode/packages/wener-client/src/api/openai-responses/schema/OpenAIResponsesMediaSchema.ts" .
printf '{"private":true,"type":"module"}\n' > package.json
npm install --cache "$work/npm-cache" --ignore-scripts --no-audit --no-fund --save-exact "zod@$zod_version"
node --input-type=module - "$zod_version" "$zod_integrity" <<'JS'
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
assert(Number(process.versions.node.split('.')[0]) >= 24, 'Node 24+ required');
const x=JSON.parse(readFileSync('package-lock.json','utf8')).packages['node_modules/zod'];
assert.equal(x.version,process.argv[2]);
assert.equal(x.integrity,process.argv[3]);
JS
node --input-type=module - "$fixtures" <<'JS'
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
registerHooks({resolve(specifier,context,next){
  return next(specifier==='./OpenAIResponsesMediaSchema'?specifier+'.ts':specifier,context);
}});
const C=await import('./OpenAIChatCompletionsSchema.ts');
const R=await import('./OpenAIResponsesSchema.ts');
const schemas={
  'chat-request':C.OpenAIChatCompletionsRequestSchema,
  'chat-response':C.OpenAIChatCompletionsResponseSchema,
  'chat-chunk':C.OpenAIChatCompletionsChunkSchema,
  'responses-request':R.OpenAIResponsesRequestSchema,
  'responses-response':R.OpenAIResponsesResponseSchema,
  'responses-event':R.OpenAIResponsesStreamEventSchema,
  'openai-error':C.OpenAIChatCompletionsStreamErrorSchema,
};
const fixtureRoot=process.argv[2];
const catalog=JSON.parse(readFileSync(join(fixtureRoot,'cases.json'),'utf8'));
let matched=0, expectedDifferences=0, unexpected=0, checked=0;
for(const row of catalog){
  assert(schemas[row.kind],`Unknown kind ${row.kind}`);
  let accepted=false;
  let parseError=false;
  let input;
  try{ input=JSON.parse(readFileSync(join(fixtureRoot,row.file),'utf8')); }
  catch(e){ if(!(e instanceof SyntaxError)) throw e; parseError=true; }
  if(!parseError){
    const result=schemas[row.kind].safeParse(input);
    accepted=result.success;
    if(accepted) assert.deepEqual(result.data,input,`${row.file}: parsed JSON changed`);
  }
  checked++;
  const agrees=accepted===row.accept;
  const expected=row.wode==='wood-extension' && row.wodeAccept===accepted;
  assert(typeof row.wodeAccept==='boolean', `Missing explicit Wode expectation for ${row.file}`);
  if(accepted!==row.wodeAccept) {
    unexpected++; console.log(`UNEXPECTED WODE EXPECTATION ${row.file}`); continue;
  }
  if(agrees) matched++; else if(expected) expectedDifferences++; else unexpected++;
  console.log(`${agrees?'MATCH':expected?'EXTENSION':'UNEXPECTED'} ${row.file}: Wode ${accepted?'accept':'reject'} / Wood expected ${row.accept?'accept':'reject'}`);
}
console.log(`${checked} cases: ${matched} match, ${expectedDifferences} extension differences, ${unexpected} unexpected. JSON.parse semantics only; no lexical preservation claim.`);
if(unexpected)process.exitCode=1;
JS
