import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {recommend,validateEvent,validateRequest,aggregate,today} from '../public/lib/domain.js';
import {validateAI} from '../server/recommend.mjs';
const catalog=JSON.parse(await readFile(new URL('../public/data/catalog.json',import.meta.url)));
test('planner prioritizes growers when time allows, respects hard time limit',()=>{
  assert.equal(recommend(catalog,{hours:8,interest:'cultivo',language:'es'})[0].id,'aranjuez-vip');
  assert.deepEqual(recommend(catalog,{hours:4,interest:'cultivo',language:'es'}).map(r=>r.id),['aranjuez-vip']);
  assert.equal(recommend(catalog,{hours:6,interest:'gastronomia',language:'en'})[0].id,'aranjuez-vip');
});
test('requests reject invalid calendar dates, past dates and oversized groups',()=>{
  const request={id:randomUUID(),routeId:'clasica',date:today(),people:2,language:'es'};
  assert.equal(validateRequest(request,catalog),true);
  for(const patch of [{people:21},{people:1.5},{date:'2027-02-30'},{date:'2020-01-01'},{routeId:'inventada'},{id:'x'}])assert.equal(validateRequest({...request,...patch},catalog),false);
});
test('event validation rejects unknown activities and stale events',()=>{
  const event={id:randomUUID(),sessionId:randomUUID(),routeId:'clasica',type:'activity_view',activityId:'cata',at:Date.now()};
  assert.equal(validateEvent(event,catalog),true);
  assert.equal(validateEvent({...event,activityId:'inventada'},catalog),false);
  assert.equal(validateEvent({...event,at:Date.now()-31*86400000},catalog),false);
});
test('metrics count distinct sessions and keep requests separate from contact rate',()=>{
  const sessionId=randomUUID();const base={sessionId,routeId:'clasica'};
  const events=[{...base,type:'route_view'},{...base,type:'route_view'},{...base,type:'contact_open'},{...base,type:'activity_view',activityId:'cata'},{...base,type:'activity_view',activityId:'cata'},{...base,sessionId:'another',type:'contact_open'}];
  const [r]=aggregate(catalog,events,[{routeId:'clasica'},{routeId:'clasica'}]);
  assert.equal(r.views,1);assert.equal(r.contacts,1);assert.equal(r.contactRate,100);assert.equal(r.requests,2);assert.equal(r.activities.find(a=>a.name.includes('Degustación')).views,1);
  assert.equal(aggregate(catalog,[],[])[0].contactRate,null);
});
test('AI grounding rejects invented routes, duplicates, empty results',()=>{
  assert.equal(validateAI({routeIds:['clasica'],reason:'Propuesta'},['clasica']),true);
  for(const routeIds of [['inventada'],['clasica','clasica'],[]])assert.equal(validateAI({routeIds,reason:'x'},['clasica']),false);
});
test('catalog routes reference existing stops and activities have unique IDs',()=>{
  for(const route of catalog.routes){assert.equal(new Set(route.activities.map(a=>a.id)).size,route.activities.length);for(const id of route.stops)assert.ok(catalog.stops.some(s=>s.id===id));}
  for(const stop of catalog.stops.filter(s=>s.illustrative))assert.equal(stop.coords,null);
});
