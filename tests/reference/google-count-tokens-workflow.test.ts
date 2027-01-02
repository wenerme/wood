import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/count-tokens-workflow.json',import.meta.url),'utf8'));
it('pinned GenAI CountTokens direct string and explicit ordered history',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe(fixture.method);
      expect(r.headers.get('x-goog-api-key')).toBe('offline-test-key');
      expect(r.headers.get('content-type')).toBe('application/json');
      expect(await r.json()).toEqual(fixture.bodies[n===2?0:n]);
      const response=n===2?fixture.error:fixture.responses[n];
      return new Response(JSON.stringify(response),{status:n++===2?400:200,headers:{'content-type':'application/json'}});
    });
    const sdk=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const direct=await sdk.models.countTokens({model:'fixture-count',contents:'计数 fixture'});
    expect(direct).toMatchObject({totalTokens:0,cachedContentTokenCount:0});
    expect(direct).not.toHaveProperty('promptTokensDetails');
    expect(direct).not.toHaveProperty('future');
    const history=await sdk.models.countTokens({model:'models/fixture-count',contents:fixture.bodies[1].contents});
    expect(history).toMatchObject({totalTokens:7,cachedContentTokenCount:2});
    expect(history).not.toHaveProperty('cacheTokensDetails');
    for(const config of [{systemInstruction:'fixture'},{tools:[]},{generationConfig:{}}]){
      await expect(sdk.models.countTokens({model:'fixture-count',contents:'计数 fixture',config})).rejects.toThrow(/only supported/);
    }
    expect(fetch).toHaveBeenCalledTimes(2);
    await expect(sdk.models.countTokens({model:'fixture-count',contents:'计数 fixture'})).rejects.toMatchObject({status:400});
    expect(fetch).toHaveBeenCalledTimes(3);
  }finally{vi.unstubAllGlobals()}
});

import {renderCountTokensReplay,replayUrl} from './google-count-tokens-replay.ts';
it('native CountTokens replay matches independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderCountTokensReplay());
});
