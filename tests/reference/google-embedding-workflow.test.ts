import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/embedding-workflow.json',import.meta.url),'utf8'));
it('official GenAI Developer embedding uses batch route even for scalar input',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.endpoint);
      expect(r.method).toBe(fixture.method);
      expect(r.headers.get('x-goog-api-key')).toBe('offline-test-key');
      expect(r.headers.get('content-type')).toBe('application/json');
      expect(await r.json()).toEqual(fixture.bodies[n===2?1:n]);
      const response=n===2?fixture.error:fixture.responses[n];
      return new Response(JSON.stringify(response),{status:n++===2?400:200,headers:{'content-type':'application/json'}});
    });
    const sdk=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const config={taskType:'RETRIEVAL_DOCUMENT',title:'Fixture',outputDimensionality:2};
    const batch=await sdk.models.embedContent({model:'fixture-embed',contents:['alpha','β'],config});
    expect(batch.embeddings).toEqual(fixture.responses[0].embeddings);
    expect(batch.usageMetadata).toEqual(fixture.responses[0].usageMetadata);
    expect(batch).not.toHaveProperty('futureEnvelope');
    const one=await sdk.models.embedContent({model:'models/fixture-embed',contents:'alpha',config});
    expect(one.embeddings).toEqual(fixture.responses[1].embeddings);
    expect(one.usageMetadata).toEqual(fixture.responses[1].usageMetadata);
    await expect(sdk.models.embedContent({model:'fixture-embed',contents:'alpha',config:{...config,autoTruncate:false}})).rejects.toThrow(/only supported/);
    expect(fetch).toHaveBeenCalledTimes(2);
    await expect(sdk.models.embedContent({model:'fixture-embed',contents:'alpha',config})).rejects.toMatchObject({status:400});
    expect(fetch).toHaveBeenCalledTimes(3);
  }finally{vi.unstubAllGlobals()}
});

import {renderEmbeddingReplay,replayUrl} from './google-embedding-replay.ts';
it('native embedding replay is current with pinned independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderEmbeddingReplay());
});
