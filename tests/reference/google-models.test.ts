import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/models-list-get.json',import.meta.url),'utf8'));
it('official GenAI base models list explicit next page and get metadata',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.urls[n]);
      expect(r.method).toBe(fixture.method);
      expect(await r.text()).toBe('');
      expect(r.headers.get('x-goog-api-key')).toBe('offline-test-key');
      return new Response(JSON.stringify(n<2?fixture.pages[n++]: (n++,fixture.get)),{status:200,headers:{'content-type':'application/json'}});
    });
    const sdk=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const pager=await sdk.models.list({config:{pageSize:1}});
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(pager.page).toHaveLength(1);
    expect(pager.page[0]).toMatchObject({name:'models/fixture-1',displayName:'Fixture 一',description:'',inputTokenLimit:8192,outputTokenLimit:0,supportedActions:['generateContent','futureMethod'],thinking:false});
    expect(pager.page[0]).not.toHaveProperty('baseModelId');
    expect(pager.page[0]).not.toHaveProperty('futureFlag');
    const first=pager.page[0];
    expect(pager.hasNextPage()).toBe(true);
    const next=await pager.nextPage();
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({name:'models/fixture-2',supportedActions:['embedContent'],thinking:true});
    expect(pager.hasNextPage()).toBe(false);
    const model=await sdk.models.get({model:'fixture-1'});
    expect(model).toEqual(first);
    expect(model).toMatchObject({temperature:0.5,maxTemperature:2,topP:0.9,topK:32});
    expect(model).not.toHaveProperty('supportedGenerationMethods');
    expect(model).not.toHaveProperty('baseModelId');
    expect(fetch).toHaveBeenCalledTimes(3);
  }finally{vi.unstubAllGlobals()}
});

import {renderModelsReplay,replayUrl} from './google-models-replay.ts';
it('native Models replay matches independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderModelsReplay());
});
