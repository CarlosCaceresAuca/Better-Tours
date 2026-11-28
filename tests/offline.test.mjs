import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,stat} from 'node:fs/promises';
import vm from 'node:vm';
const dist=new URL('../dist/',import.meta.url);
test('offline manifest covers local assets and service worker serves them without network',async()=>{
  const manifest=JSON.parse(await readFile(new URL('offline-assets.json',dist)));
  assert.ok(manifest.assets.includes('/'));assert.ok(manifest.assets.includes('/data/catalog.json'));assert.ok(manifest.assets.some(a=>a.endsWith('.woff2')));assert.ok(manifest.assets.some(a=>a.endsWith('.js')));
  for(const asset of manifest.assets)assert.ok((await stat(new URL(asset==='/'?'index.html':asset.slice(1),dist))).isFile());
  const handlers={},saved=new Map();let network=0;const fakeCache={addAll:async assets=>{for(const a of assets)saved.set(a,{cached:a});},match:async key=>saved.get(key)};
  const context={self:{location:{origin:'https://example.test'},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(type,fn)=>handlers[type]=fn},caches:{open:async()=>fakeCache,keys:async()=>[manifest.cache],delete:async()=>{}},URL,fetch:async()=>{network++;throw new Error('Offline');}};
  vm.runInNewContext(await readFile(new URL('sw.js',dist),'utf8'),context);
  let pending;handlers.install({waitUntil:p=>pending=p});await pending;
  let reply;handlers.fetch({request:{url:'https://example.test/',method:'GET',mode:'navigate'},respondWith:p=>reply=p});assert.equal((await reply).cached,'/');assert.equal(network,0);
  for(const path of ['/api/admin/metrics','/api/requests','/organizador/']){let intercepted=false;handlers.fetch({request:{url:'https://example.test'+path,method:'GET'},respondWith:()=>intercepted=true});assert.equal(intercepted,false);}
  let intercepted=false;handlers.fetch({request:{url:'https://tile.openstreetmap.org/1/1/1.png',method:'GET'},respondWith:()=>intercepted=true});assert.equal(intercepted,false);
});
