import {readFile} from 'node:fs/promises';
const manifest=JSON.parse(await readFile(new URL('../rutasync/static/rutasync/cloudinary-images.json',import.meta.url),'utf8'));
let original=0,delivered=0;
for(const [name,item] of Object.entries(manifest)){
 const r=await fetch(item.url,{headers:{Accept:'image/webp'},signal:AbortSignal.timeout(30000)});
 if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error(name+': imagen no disponible ('+r.status+')');
 const size=(await r.arrayBuffer()).byteLength;original+=item.bytes;delivered+=size;
 console.log(name+': OK '+size+' bytes');
}
console.log(JSON.stringify({originalBytes:original,optimizedBytes:delivered,reductionPercent:Math.round((1-delivered/original)*100)}));
