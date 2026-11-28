import {readFile} from 'node:fs/promises';
import {test,after,before} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,runTransaction,serverTimestamp} from 'firebase/firestore';
let env;
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-bettertours',firestore:{host:'127.0.0.1',port:8087,rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8')}})});
after(async()=>{await env?.cleanup()});
const ref=(db,c,id)=>doc(db,c,String(id));
const profile={name:'Agencia',organization:'Organización',role:'agency'};
test('profiles cannot self-promote; private trips remain private',async()=>{
 const a=env.authenticatedContext('agency-a').firestore(),b=env.authenticatedContext('agency-b').firestore(),anon=env.unauthenticatedContext().firestore();
 await assertSucceeds(setDoc(ref(a,'users','agency-a'),profile));
 await assertFails(updateDoc(ref(a,'users','agency-a'),{role:'admin'}));
 await assertFails(setDoc(ref(b,'users','agency-a'),profile));
 const t={id:1,agencyId:'agency-a',agency:'A',name:'Grupo',date:'2026-12-20',people:18,revision:1,submitted:false,cancelled:false,stops:[],fixed:0,sale:0,updatedAt:serverTimestamp()};
 await assertSucceeds(setDoc(ref(a,'trips',1),t));
 await assertFails(getDoc(ref(b,'trips',1)));await assertFails(getDoc(ref(anon,'trips',1)));
});
test('realistic send, competing confirmations, cancellation and capacity integrity',async()=>{
 await env.withSecurityRulesDisabled(async ctx=>{const db=ctx.firestore();for(const uid of ['a','b','host'])await setDoc(ref(db,'users',uid),{...profile,role:uid==='host'?'host':'agency'});
 const establishment={id:10,ownerId:'host',name:'Huerta',category:'huerta',area:'Tarija',description:'',tags:[],service:'Visita',duration:60,price:10,contact:'Contacto',sourceUrl:'',provenance:'registered',image:'',imageUrl:'',updatedAt:serverTimestamp()};await setDoc(ref(db,'establishments',10),establishment);
 await setDoc(ref(db,'slots','10_2026-12-20'),{id:'10_2026-12-20',establishmentId:10,ownerId:'host',date:'2026-12-20',start:'08:00',end:'18:00',capacity:24,used:0,blocked:false,lastRequest:'',updatedAt:serverTimestamp()});
 for(const [uid,key] of [['a',20],['b',21]])await setDoc(ref(db,'trips',key),{id:key,agencyId:uid,agency:uid,name:'Grupo',date:'2026-12-20',people:18,revision:1,submitted:true,cancelled:false,stops:[{id:key,establishmentId:10,slotId:'10_2026-12-20',start:'09:00',duration:60}],fixed:100,sale:500,updatedAt:serverTimestamp()});
 });
 const host=env.authenticatedContext('host').firestore();
 for(const [uid,key] of [['a',20],['b',21]]){const db=env.authenticatedContext(uid).firestore();
  await assertSucceeds(getDoc(ref(db,'requests',key)));
  const r={id:key,tripId:key,tripName:'Grupo',agencyId:uid,agency:uid,hostId:'host',establishmentId:10,name:'Huerta',date:'2026-12-20',people:18,revision:1,position:0,slotId:'10_2026-12-20',start:'09:00',duration:60,state:'pending',note:'',alternative:null,requestedAt:serverTimestamp(),respondedAt:null};
  await assertSucceeds(setDoc(ref(db,'requests',key),r));
  await assertFails(updateDoc(ref(db,'requests',key),{state:'confirmed',respondedAt:serverTimestamp()}));
 }
 await assertFails(getDoc(ref(host,'trips',20)));
 await assertFails(updateDoc(ref(host,'slots','10_2026-12-20'),{used:0,lastRequest:'20',updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(ref(host,'requests',20),{state:'confirmed',respondedAt:serverTimestamp()}));
 async function confirm(key){return runTransaction(host,async tx=>{const sr=ref(host,'slots','10_2026-12-20');const s=(await tx.get(sr)).data();await tx.get(ref(host,'requests',key));if(s.used+18>s.capacity)throw Error('Sin cupos');tx.update(sr,{used:s.used+18,lastRequest:String(key),updatedAt:serverTimestamp()});tx.update(ref(host,'requests',key),{state:'confirmed',respondedAt:serverTimestamp()})})}
 const results=await Promise.allSettled([confirm(20),confirm(21)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await getDoc(ref(host,'slots','10_2026-12-20'))).data().used,18);
 const key=results[0].status==='fulfilled'?20:21,uid=key===20?'a':'b',agency=env.authenticatedContext(uid).firestore();
 await assertFails(updateDoc(ref(agency,'trips',key),{people:1,updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(ref(agency,'requests',key),{state:'cancelled',respondedAt:serverTimestamp()}));
 await assertSucceeds(runTransaction(agency,async tx=>{const sr=ref(agency,'slots','10_2026-12-20'),s=(await tx.get(sr)).data();await tx.get(ref(agency,'requests',key));tx.update(sr,{used:s.used-18,lastRequest:String(key),updatedAt:serverTimestamp()});tx.update(ref(agency,'requests',key),{state:'cancelled',respondedAt:serverTimestamp()})}));
 assert.equal((await getDoc(ref(host,'slots','10_2026-12-20'))).data().used,0);
 await assertSucceeds(updateDoc(ref(host,'slots','10_2026-12-20'),{blocked:true,updatedAt:serverTimestamp()}));
});
