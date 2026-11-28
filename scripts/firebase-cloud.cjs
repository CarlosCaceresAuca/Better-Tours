const path=require('node:path');
async function main(){
 const auth=require(path.join(process.argv[2],'lib/auth.js')),account=auth.getGlobalDefaultAccount();
 if(account?.user.email!=='galahad2ds@gmail.com')throw Error('Selecciona Galahad.');
 const token=await auth.getAccessToken(account.tokens.refresh_token,['https://www.googleapis.com/auth/cloud-platform']);
 async function call(url,method='GET',body){const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const value=await r.json();if(!r.ok)throw Error(r.status+': '+(value.error?.message||'Solicitud fallida'));return value}
 const mode=process.argv[3];
 if(mode==='enable-firestore'){const r=await call('https://serviceusage.googleapis.com/v1/projects/448677649086/services/firestore.googleapis.com:enable','POST',{});console.log(JSON.stringify({operation:r.name,done:r.done}));}
 else if(mode==='billing'){const r=await call('https://cloudbilling.googleapis.com/v1/projects/bettertours-alfa/billingInfo');console.log(JSON.stringify({billingEnabled:r.billingEnabled}));}
 else if(mode==='seed'){
  const catalog=require('../public/data/catalog.json'),images=require('../rutasync/static/rutasync/cloudinary-images.json');
  const fields=v=>Object.fromEntries(Object.entries(v).map(([k,x])=>[k,x===null?{nullValue:null}:typeof x==='number'?{integerValue:String(x)}:Array.isArray(x)?{arrayValue:{values:x.map(s=>({stringValue:s}))}}:{stringValue:x}]));
  let index=100;for(const s of catalog.stops){const source=catalog.sources.find(x=>x.id===s.sourceId);const e={id:++index,ownerId:null,name:s.name,category:['finca','vinoteca'].includes(s.kind)?s.kind:'bodega',area:s.area,description:'Referencia pública. Contacta al establecimiento para confirmar servicios y condiciones.',tags:['vino','viticultura'],service:'Servicio por confirmar',duration:60,price:null,contact:'',sourceUrl:source.url,provenance:'reference',image:'bodega-3.jpg',imageUrl:images['bodega-3.jpg'].url,updatedAt:new Date().toISOString()};
   const url='https://firestore.googleapis.com/v1/projects/bettertours-alfa/databases/(default)/documents/establishments/'+e.id;
   try{await call(url);console.log(e.id+': existente, preservado');}catch(err){if(!err.message.startsWith('404:'))throw err;await call(url+'?currentDocument.exists=false','PATCH',{fields:fields(e)});console.log(e.id+': referencia creada');}
  }
 }else throw Error('Modo no permitido');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
