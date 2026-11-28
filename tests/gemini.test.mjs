import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {aiRecommend} from '../server/recommend.mjs';
import {recommend} from '../public/lib/domain.js';
const catalog=JSON.parse(await readFile(new URL('../public/data/catalog.json',import.meta.url)));
const prefs={hours:4,interest:'cultivo',language:'es'};
test('unknown durations are excluded; every route has a traceable source',()=>{
  for(const route of catalog.routes)assert.ok(catalog.sources.some(s=>s.id===route.sourceId && s.url.startsWith('https://')));
  const ranked=recommend(catalog,{...prefs,hours:8});
  assert.ok(ranked.length);assert.ok(ranked.every(r=>Number.isFinite(r.hours)));
  assert.equal(ranked.some(r=>r.id==='vino-singani'),false);
});
test('Gemini sends only eligible catalog and preferences; rejects quota and invented IDs',async t=>{
  const old={AI_PROVIDER:process.env.AI_PROVIDER,GEMINI_API_KEY:process.env.GEMINI_API_KEY,GEMINI_MODEL:process.env.GEMINI_MODEL};
  t.after(()=>{for(const[k,v]of Object.entries(old))if(v===undefined)delete process.env[k];else process.env[k]=v;});
  Object.assign(process.env,{AI_PROVIDER:'gemini',GEMINI_API_KEY:'test-secret',GEMINI_MODEL:'test-model'});
  const fetcher=async(url,options)=>{
    assert.ok(url.endsWith('/test-model:generateContent'));assert.equal(url.includes('test-secret'),false);
    assert.equal(options.headers['x-goog-api-key'],'test-secret');
    const body=JSON.parse(options.body),input=JSON.parse(body.contents[0].parts[0].text);
    assert.deepEqual(Object.keys(input).sort(),['catalog','preferences']);
    assert.deepEqual(input.catalog.map(r=>r.id),['aranjuez-vip']);
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({routeIds:['aranjuez-vip'],reason:'Confirma con el anfitrión.'})}]}}],usageMetadata:{promptTokenCount:100,candidatesTokenCount:20}})};
  };
  const result=await aiRecommend(catalog,prefs,{fetcher});
  assert.equal(result.provider,'gemini');assert.equal(result.usage.inputTokens,100);
  await assert.rejects(aiRecommend(catalog,prefs,{fetcher:async()=>({ok:false,status:429})}),/AI_QUOTA_EXCEEDED/);
  await assert.rejects(aiRecommend(catalog,prefs,{fetcher:async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"routeIds":["inventada"],"reason":"x"}'}]}}]})})}),/AI_UNGROUNDED_RESULT/);
});
