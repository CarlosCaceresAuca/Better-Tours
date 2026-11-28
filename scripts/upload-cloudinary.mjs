import {readFile,writeFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('cloudinary-client.config.json',root),'utf8'));
const target=new URL('rutasync/static/rutasync/cloudinary-images.json',root);
let manifest={};try{manifest=JSON.parse(await readFile(target,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e}
for(const name of await readdir(new URL('rutasync/static/rutasync/images/',root))){
 if(!name.endsWith('.jpg'))continue;
 const bytes=await readFile(new URL('rutasync/static/rutasync/images/'+name,root));
 const hash=createHash('sha256').update(bytes).digest('hex');
 if(manifest[name]?.sha256===hash){console.log(name+': ya subido');continue}
 const body=new FormData();body.set('file',new Blob([bytes],{type:'image/jpeg'}),name);body.set('upload_preset',config.uploadPreset);body.set('asset_folder','bettertours');body.set('tags','bettertours');
 const response=await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,{method:'POST',body,signal:AbortSignal.timeout(60000)});
 const result=await response.json();
 if(!response.ok)throw Error(`Carga ${name}: ${response.status} ${result.error?.message||'Error'}`);
 const url=new URL(result.secure_url);
 if(url.origin!=='https://res.cloudinary.com'||!url.pathname.startsWith('/'+config.cloudName+'/image/upload/'))throw Error('URL de entrega inesperada');
 manifest[name]={url:url.href.replace('/image/upload/','/image/upload/f_auto,q_auto,c_limit,w_1400/'),originalUrl:url.href,publicId:result.public_id,sha256:hash,bytes:result.bytes};
 await writeFile(target,JSON.stringify(manifest,null,2)+'\n');console.log(name+': subido');
}
