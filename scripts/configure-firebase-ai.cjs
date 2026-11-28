const path=require('node:path');
async function main(){
 const auth=require(path.join(process.argv[2],'lib/auth.js')),account=auth.getGlobalDefaultAccount();
 if(account?.user.email!=='galahad2ds@gmail.com')throw Error('Selecciona Galahad.');
 const token=await auth.getAccessToken(account.tokens.refresh_token,['https://www.googleapis.com/auth/cloud-platform']);
 async function call(url,method='GET',body){const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const b=await r.json();if(!r.ok)throw Error(r.status+': '+(b.error?.message||'Error'));return b}
 const billing=await call('https://cloudbilling.googleapis.com/v1/projects/bettertours-alfa/billingInfo');
 if(billing.billingEnabled)throw Error('Proyecto con facturación activa: requiere revisar costos antes de configurar IA.');
 for(const service of ['firebasevertexai.googleapis.com','generativelanguage.googleapis.com']){
  let op=await call('https://serviceusage.googleapis.com/v1/projects/448677649086/services/'+service+':enable','POST',{});
  for(let i=0;op.name&&!op.done&&i<15;i++){await new Promise(r=>setTimeout(r,1000));op=await call('https://serviceusage.googleapis.com/v1/'+op.name)}
  if(op.error)throw Error(service+': '+op.error.message);console.log(service+': habilitada');
 }
 const url='https://firebasevertexai.googleapis.com/v1beta/projects/bettertours-alfa/locations/global/config';
 let config;try{config=await call(url)}catch(e){if(!e.message.startsWith('404:'))throw e;config={}}
 console.log(JSON.stringify({configured:!!config.generativeLanguageConfig,trafficFilter:config.trafficFilter||null}));
 if(!config.generativeLanguageConfig){await call(url+'?updateMask=generative_language_config','PATCH',{name:'projects/bettertours-alfa/locations/global/config',generativeLanguageConfig:{}});console.log('Proveedor Gemini Developer configurado sin clave en el cliente.');}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
