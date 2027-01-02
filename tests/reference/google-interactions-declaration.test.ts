import {GoogleGenAI} from '@google/genai';
import {expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
const fixture=JSON.parse(readFileSync(new URL('../../fixtures/reference/google/interactions-declaration.json',import.meta.url),'utf8'));
it('official GenAI Interactions unary create/get endpoint and body/query modes',async()=>{
  vi.stubGlobal('fetch',()=>{throw new Error('Network forbidden')});
  try{
    let n=0;
    const fetch=vi.fn(async(input:URL|RequestInfo,init?:RequestInit)=>{
      const r=new Request(input,init);
      const target=n++===0?fixture.create:fixture.get;
      expect(r.url).toBe(target.url);
      expect(r.method).toBe(target.method);
      expect(r.headers.get('accept')).toBe('application/json');
      expect(r.headers.get('content-type')).toBe('application/json');
      expect(r.headers.get('x-goog-api-key')).toBe('offline-test-key');
      if(r.method==='POST')expect(await r.json()).toEqual(target.body);
      else expect(await r.text()).toBe('');
      return new Response(JSON.stringify(fixture.resource),{status:200,headers:{'content-type':'application/json'}});
    });
    const g=new GoogleGenAI({apiKey:'offline-test-key',httpOptions:{baseUrl:'https://fixture.invalid',apiVersion:'v1beta',fetch,retryOptions:{attempts:1}}});
    const created=await g.interactions.create({model:'fixture',input:'Color?',stream:false,automatic_continuation:false});
    const got=await g.interactions.get('fixture',{include_input:false,stream:false});
    for(const value of [created,got]){
      expect(value.id).toBe('fixture');
      expect(value.status).toBe('completed');
      expect(value.steps).toEqual(fixture.resource.steps);
      expect(value.usage).toEqual(fixture.resource.usage);
      expect(value.output_text).toBe('Blue.');
    }
    expect(fetch).toHaveBeenCalledTimes(2);
  }finally{vi.unstubAllGlobals()}
});
import {renderInteractionsReplay,replayUrl} from './google-interactions-replay.ts';
it('native Interactions replay matches independent fixture',()=>{
  expect(readFileSync(replayUrl,'utf8')).toBe(renderInteractionsReplay());
});
