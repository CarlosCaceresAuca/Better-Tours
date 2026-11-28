const fs=require('node:fs'),path=require('node:path');
const catalog=require('../public/data/catalog.json'),images=require('../rutasync/static/rutasync/cloudinary-images.json');
const food='https://tarijaturismo.com/donde-comer/',agencies='https://tarijaturismo.com/operadoras-de-turismo/',transport='https://tarijaturismo.com/como-moverse/';
const additions=[
 [201,'Casona del Molino','restaurante','Barrio El Molino, Bolívar final esq. Ingavi, Tarija','Churrasquería','+591 78701001',food],
 [202,'El Fogón del Gringo','restaurante','La Madrid 1051, Plaza Uriondo, Tarija','Churrasquería','+591 65817915',food],
 [203,'El Marqués','restaurante','La Madrid entre Sucre y Gral. Trigo, Tarija','Restaurante y bar','+591 75126668',food],
 [204,'La Peña by Laura Vaca','restaurante','15 de Abril entre Daniel Campos y Colón, Tarija','Gastronomía','+591 75144240',food],
 [205,'Belén Restaurante','restaurante','Colón 536 entre 15 de Abril y La Madrid, Tarija','Restaurante y cafetería','+591 46675838 / +591 75112000',food],
 [206,'Aires Travel','agencia','Av. Jaime Paz Estenssoro 342, Tarija','Operadora de turismo','+591 72994773',agencies],
 [207,'Aloja Tours','agencia','Barrio La Huerta, Los Olivos esq. Los Molles, Tarija','Operadora de turismo','+591 64323125 / +591 76161149',agencies],
 [208,'Viva Tours','agencia','Bolívar 251, edificio Ex Hansa, nivel 2, oficina 6, Tarija','Tours y coordinación de viajes','+591 65826498','https://vivatoursbolivia.com/contacto/'],
 [209,'Barron Rent A Car · Tarija','transporte','Ingavi E-339 entre Méndez y Santa Cruz, Tarija','Alquiler de vehículos','+591 71860363','https://abarrons.com/contact/'],
 [210,'Radio Móvil Andaluz','transporte','Ciudad de Tarija','Radio taxi y traslados urbanos','+591 69305088 / +591 46633010',transport],
 [211,'Asociación de Transporte La Veloz','transporte','Av. Las Américas, junto a plazuela San Gerónimo, Tarija','Transporte intermunicipal en minivans','+591 71860037',transport],
 [212,'Granja Porcina El Ñañito','huerta','Comunidad Potrerillos, Padcaya, Tarija','Visita a granja y producción local','','https://tarija.com.bo/padcaya/produccion-local/granja-porcina-el-nanito']
];
const photoKeys=['bodega-1.jpg','bodega-2.jpg','bodega-3.jpg','vid-vertical.jpg','cata.jpg','valle.jpg','productor-1.jpg'];
const entries=catalog.stops.map((s,i)=>({id:101+i,image:photoKeys[i%photoKeys.length],imageUrl:images[photoKeys[i%photoKeys.length]].url}));
for(const [id,name,category,area,service,contact,sourceUrl] of additions)entries.push({id,ownerId:null,name,category,area,service,contact,sourceUrl,provenance:'reference',description:'Referencia de una fuente pública consultada el 28/11/2026. Consulta directamente las condiciones para grupos, horarios y disponibilidad.',tags:category==='restaurante'?['gastronomía','restaurante','Tarija']:category==='huerta'?['agroturismo','granja','producción local']:[category,'Tarija'],duration:60,price:null,image:category==='huerta'?'productor-1.jpg':'',imageUrl:category==='huerta'?images['productor-1.jpg'].url:'',updatedAt:'2026-11-28'});
const encode=v=>v===null?{nullValue:null}:typeof v==='number'?{integerValue:String(v)}:Array.isArray(v)?{arrayValue:{values:v.map(encode)}}:{stringValue:v};
async function main(){
 const auth=require(path.join(process.argv[2],'lib/auth.js')),account=auth.getGlobalDefaultAccount();if(account?.user.email!=='galahad2ds@gmail.com')throw Error('Se requiere la cuenta de Galahad');
 const token=await auth.getAccessToken(account.tokens.refresh_token,['https://www.googleapis.com/auth/cloud-platform']);
 const base='https://firestore.googleapis.com/v1/projects/bettertours-alfa/databases/(default)/documents/establishments/';
 async function call(url,method='GET',body){const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const value=await r.json();if(r.status===404)return null;if(!r.ok)throw Error(r.status+': '+value.error?.message);return value}
 const plan=[];for(const entry of entries){const old=await call(base+entry.id);if(old&&(old.fields.ownerId?.stringValue||old.fields.provenance?.stringValue!=='reference')){console.log('Preservado registro ajeno: '+entry.id);continue}if(!old&&entry.id<200)throw Error('Falta referencia original '+entry.id);plan.push({entry,old});}
 fs.mkdirSync('data',{recursive:true});fs.writeFileSync('data/directory-before-'+Date.now()+'.json',JSON.stringify(plan,null,2));
 console.log('Plan: '+plan.length+' referencias; 13 fotografías actualizadas y 12 proveedores nuevos.');
 if(!process.argv.includes('--apply'))return;
 for(const {entry,old} of plan){const query=new URLSearchParams();if(old){query.set('currentDocument.updateTime',old.updateTime);for(const k of Object.keys(entry))query.append('updateMask.fieldPaths',k)}else query.set('currentDocument.exists','false');await call(base+entry.id+'?'+query,'PATCH',{fields:Object.fromEntries(Object.entries(entry).map(([k,v])=>[k,encode(v)]))});console.log('Guardado '+entry.id)}
 const all=await call(base.slice(0,-1)+'?pageSize=300');const counts={};for(const d of all.documents||[]){const c=d.fields.category?.stringValue;const group=['finca','huerta'].includes(c)?'agroturismo':['bodega','vinoteca','destileria'].includes(c)?'bodegas':c;counts[group]=(counts[group]||0)+1}console.log(JSON.stringify(counts));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
