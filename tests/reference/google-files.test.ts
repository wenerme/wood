import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/files-list-get.json',import.meta.url),'utf8'));
it('official GenAI Files metadata list next page and get; no actual file transfer',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      expect(r.url).toBe(fixture.urls[n]);
      expect(r.method).toBe(fixture.method);
      expect(await r.text()).toBe('');
      expect(r.headers.get('x-goog-api-key')).toBe('offline-test-key');
      const data=n<2?fixture.pages[n]:n===2?fixture.get:fixture.error;
      return new Response(JSON.stringify(data),{status:n++===3?404:200,headers:{'content-type':'application/json'}});
    });
    const sdk=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const pager=await sdk.files.list({config:{pageSize:1}});
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(pager.page).toEqual(fixture.pages[0].files);
    expect(pager.hasNextPage()).toBe(true);
    expect(await pager.nextPage()).toEqual(fixture.pages[1].files);
    expect(pager.hasNextPage()).toBe(false);
    expect(await sdk.files.get({name:'files/fixture-1'})).toEqual(fixture.get);
    await expect(sdk.files.get({name:'missing'})).rejects.toMatchObject({status:404});
    expect(fetch).toHaveBeenCalledTimes(4);
  }finally{vi.unstubAllGlobals()}
});

import {renderFilesReplay,replayUrl} from './google-files-replay.ts';
it('native Files replay matches independent metadata fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderFilesReplay());
});
