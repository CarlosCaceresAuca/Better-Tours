import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
async function walk(dir,prefix=''){const files=[];for(const entry of await readdir(dir,{withFileTypes:true})){const relative=prefix+entry.name;if(entry.isDirectory())files.push(...await walk(join(dir,entry.name),relative+'/'));else files.push(relative);}return files;}
const files=(await walk(root)).filter(f=>!f.startsWith('organizador/')&&!['sw.js','offline-assets.json'].includes(f)).sort();
const hash=createHash('sha256');for(const f of files){hash.update(f);hash.update(await readFile(join(root,f)));}
const cache='bettertours-'+hash.digest('hex').slice(0,12);const assets=files.map(f=>f==='index.html'?'/':'/'+f);
await writeFile(join(root,'offline-assets.json'),JSON.stringify({cache,assets}));
await writeFile(join(root,'sw.js'),`
const CACHE=${JSON.stringify(cache)};
const ASSETS=${JSON.stringify(assets)};
self.addEventListener('install',event=>event.waitUntil((async()=>{try{const cache=await caches.open(CACHE);await cache.addAll(ASSETS);await self.skipWaiting();}catch(error){await caches.delete(CACHE);throw error;}})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const name of await caches.keys())if(name.startsWith('bettertours-')&&name!==CACHE)await caches.delete(name);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname.startsWith('/organizador'))return;
  if(!ASSETS.includes(url.pathname)&&event.request.mode!=='navigate')return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE);const cached=await cache.match(url.pathname);if(cached)return cached;return fetch(event.request);})());
});
`);
console.log('Offline bundle:',assets.length,'assets;',cache);
