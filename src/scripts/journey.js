import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import catalog from '../../public/data/catalog.json';
import {recommend,today,validateRequest} from '../../public/lib/domain.js';

const $=s=>document.querySelector(s);
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem('bt:'+k))??f;}catch{return f;}};
const write=(k,v)=>{try{localStorage.setItem('bt:'+k,JSON.stringify(v));return true;}catch{return false;}};
const remove=k=>{try{localStorage.removeItem('bt:'+k);}catch{}};
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
let language=read('language','es');if(!['es','en'].includes(language))language='es';
let selected=catalog.routes[0],saved=read('saved',[]),draft=read('draft',null),config={ai:false,whatsapp:null};
if(!Array.isArray(saved))saved=[];
let sessionId;try{sessionId=sessionStorage.getItem('bt:session')||crypto.randomUUID();sessionStorage.setItem('bt:session',sessionId);}catch{sessionId=crypto.randomUUID();}
const t=(es,en)=>language==='en'?en:es;
const routeName=r=>language==='en'?r.nameEn:r.name;
let consent=read('consent',false)===true;
let queue=read('events',[]);if(!Array.isArray(queue))queue=[];
queue=queue.filter(e=>e.at>Date.now()-29*86400000).slice(-500);
let syncing=false, sending=false, planning=false, installing=false, offlineReady=false;
const tracked=new Set();
function track(type,routeId=selected.id,activityId){
  if(!consent)return;const key=[type,routeId,activityId||''].join(':');if(tracked.has(key))return;tracked.add(key);
  queue.push({id:crypto.randomUUID(),sessionId,type,routeId,at:Date.now(),...(activityId?{activityId}:{})});queue=queue.slice(-500);write('events',queue);flush();
}
async function flush(){
  if(syncing||!consent||!navigator.onLine||!queue.length)return;syncing=true;
  try{const batch=queue.slice(0,50);const res=await fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({events:batch}),signal:AbortSignal.timeout(7000)});
    if(res.ok){const {accepted}=await res.json();queue=queue.filter(e=>!accepted.includes(e.id));write('events',queue);}
  }catch{}finally{syncing=false;}
}

const map=L.map('mapa-real',{scrollWheelZoom:false}).setView([-21.62,-64.67],11);
const tileLayer=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:18}).addTo(map);
let markers=L.layerGroup().addTo(map),tileErrors=0;
tileLayer.on('tileerror',()=>{if(++tileErrors>=3){$('#map-fallback').hidden=false;$('#mapa-real').hidden=true;}});
tileLayer.on('tileload',()=>{if(navigator.onLine&&selected.stops.some(id=>catalog.stops.find(s=>s.id===id).coords)){tileErrors=0;$('#map-fallback').hidden=true;$('#mapa-real').hidden=false;map.invalidateSize();}});
function renderMap(){
  markers.clearLayers();const stops=selected.stops.map(id=>catalog.stops.find(s=>s.id===id));const located=stops.filter(s=>s.coords);
  $('#mapa-real').hidden=!navigator.onLine||!located.length;$('#map-fallback').hidden=navigator.onLine&&located.length>0;
  const fallback=$('#map-fallback p');fallback.textContent=!located.length?t('Los anfitriones de esta propuesta aún no tienen ubicaciones verificadas. Puedes explorar las actividades; el mapa se habilitará al confirmarlas.','Hosts on this proposed route do not yet have verified locations. Explore the activities while we confirm them.'):t('Sin conexión puedes leer las paradas y actividades guardadas. El plano de calles y la navegación necesitan internet.','Saved stops and activities work offline. Street maps and navigation need an internet connection.');
  for(const stop of located){const marker=L.circleMarker(stop.coords,{radius:9,color:'#fffdf9',weight:3,fillColor:'#57132a',fillOpacity:1});const label=el('strong',stop.name);marker.bindTooltip(label);marker.addTo(markers);}
  if(located.length&&navigator.onLine){map.invalidateSize();map.fitBounds(L.latLngBounds(located.map(s=>s.coords)),{padding:[35,35],maxZoom:13});}
}
function renderSaved(){
  const target=$('#saved-routes');target.replaceChildren();const routes=catalog.routes.filter(r=>saved.includes(r.id));
  if(!routes.length)target.textContent=t('Todavía no guardaste rutas.','No saved routes yet.');
  for(const r of routes){const button=el('button',routeName(r),'text-button');button.type='button';button.onclick=()=>selectRoute(r.id);target.append(button);}
}
function selectRoute(id,record=true){
  selected=catalog.routes.find(r=>r.id===id)||catalog.routes[0];
  document.querySelectorAll('[data-route]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.route===selected.id)));
  $('#selected-name').textContent=routeName(selected);$('#selected-description').textContent=language==='en'?selected.descriptionEn:selected.description;
  const source=catalog.sources.find(s=>s.id===selected.sourceId);
  $('#route-warning').textContent=t(selected.conditions,selected.conditionsEn);
  const provenance=$('#route-source');provenance.replaceChildren();
  provenance.append(el('small',t('Fuente consultada: ','Source checked: ')+source.checkedAt+' · '));
  const sourceLink=el('a',t('Consultar oferta publicada ↗','View published offer ↗'));sourceLink.href=source.url;sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.onclick=()=>track('contact_open');provenance.append(sourceLink);
  if(selected.stopMode==='alternatives')provenance.append(el('p',t('Se visitan 3 bodegas; las siguientes son alternativas del proveedor, no cinco paradas confirmadas.','Three wineries are visited; the following are provider alternatives, not five confirmed stops.')));
  const list=$('#stop-list');list.replaceChildren();
  for(const id of selected.stops){const stop=catalog.stops.find(s=>s.id===id);const li=el('li');const content=el('div');content.append(el('strong',stop.name),el('small',stop.illustrative?t('Perfil ilustrativo · ubicación por confirmar','Illustrative profile · location pending'):stop.area));
    const a=el('a',t('Buscar por nombre en Maps ↗','Search by name in Maps ↗'));a.href='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(stop.name+' Tarija Bolivia');a.target='_blank';a.rel='noopener noreferrer';content.append(a);li.append(content);list.append(li);}
  const activities=$('#activities');activities.replaceChildren();
  for(const activity of selected.activities){const details=el('details');details.append(el('summary',language==='en'?activity.nameEn:activity.name),el('p',t('Actividad descrita por la fuente. Confirma condiciones y disponibilidad antes de viajar.','Activity described by the source. Confirm conditions and availability before travelling.')));const routeId=selected.id;details.addEventListener('toggle',()=>{if(details.open)track('activity_view',routeId,activity.id);});activities.append(details);}
  $('#request-form select[name=routeId]').value=selected.id;$('#saved-status').textContent=saved.includes(selected.id)?t('Ruta guardada en este dispositivo.','Route saved on this device.'):'';
  renderMap();if(record)track('route_view');
}
document.querySelectorAll('[data-route]').forEach(button=>button.addEventListener('click',()=>selectRoute(button.dataset.route)));
$('#save-route').onclick=()=>{if(!saved.includes(selected.id))saved.push(selected.id);const ok=write('saved',saved);renderSaved();$('#saved-status').textContent=ok?t('Ruta guardada. Descarga también la guía para poder abrir la web sin señal.','Route saved. Download the guide too, so the website opens offline.'):t('Tu navegador no permite guardar datos.','Your browser cannot save data.');if(ok)track('guide_saved');};
$('#planner-form').onsubmit=async event=>{
  event.preventDefault();if(planning)return;planning=true;const button=$('#planner-form button');button.disabled=true;
  const data=new FormData(event.currentTarget);const preferences={hours:Number(data.get('hours')),interest:data.get('interest'),language};const rules=recommend(catalog,preferences);let result={mode:'rules',routeIds:rules.map(r=>r.id)};
  $('#planner-result').textContent=t('Buscando una propuesta para ti…','Finding a proposal for you…');$('#comparison').hidden=true;
  try{
    if($('#use-ai').checked&&navigator.onLine){try{const res=await fetch('/api/recommend',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(preferences),signal:AbortSignal.timeout(21000)});if(res.ok)result=await res.json();else result.reason=t('IA no disponible. Se aplicaron reglas.','AI unavailable. Rules were used.');}catch{result.reason=t('Sin respuesta del servicio de IA. Se aplicaron reglas.','No response from the AI service. Rules were used.');}}
    const best=catalog.routes.find(r=>r.id===result.routeIds[0])||rules[0];if(!best){$('#planner-result').textContent=t('No hay recorridos con duración confirmable para ese tiempo. Consulta las ofertas y al operador.','No routes with a published duration fit this time. Browse offers and ask the provider.');return;}selectRoute(best.id);
    $('#planner-result').textContent=(result.mode==='ai'?'IA · ':'Reglas / Rules · ')+routeName(best)+` (~${best.hours} h). `+(result.reason||t('Ordenamos por tu interés entre las rutas que caben en tu tiempo. Son propuestas, no reservas.','Ranked by your interest among routes fitting your time. These are proposals, not bookings.'));
    if($('#use-ai').checked){$('#comparison').hidden=false;$('#comparison').textContent=t('Mismo caso: reglas → ','Same case: rules → ')+routeName(rules[0])+t(' | IA → ',' | AI → ')+(result.mode==='ai'?routeName(best)+` · ${result.latencyMs} ms`:t('no ejecutada; respaldo por reglas','not executed; rules fallback'));}
  }finally{planning=false;button.disabled=false;}
};
function renderLanguage(){
  $('#language').value=language;document.querySelectorAll('[data-es][data-en]').forEach(n=>n.textContent=n.dataset[language]);
  // Only the planning flow is translated; the editorial page remains Spanish.
  $('#planificar').lang=language;$('#solicitar').lang=language;
  selectRoute(selected.id,false);renderSaved();updateConnection();if(draft)renderDraft();
}
$('#language').onchange=e=>{language=e.target.value;write('language',language);renderLanguage();};

const dateInput=$('#request-form input[name=date]');dateInput.min=today();
function messageFor(r){const route=catalog.routes.find(x=>x.id===r.routeId);return r.language==='en'?`Hello! I would like to enquire about ${route.nameEn} on ${r.date} for ${r.people} people. Please confirm availability, activities, price, transport and meeting point. Reference: ${r.id}. This is not a confirmed booking.`:`¡Hola! Quisiera consultar ${route.name} para el ${r.date}, ${r.people} personas. ¿Pueden confirmar disponibilidad, actividades, precio, traslado y punto de encuentro? Referencia: ${r.id}. No es una reserva confirmada.`;}
function renderDraft(){
  if(!draft)return;$('#request-message').hidden=false;$('#request-message').value=messageFor(draft);$('#request-actions').hidden=false;$('#send-request').disabled=draft.state==='received'||draft.state==='queued';
  $('#send-request').textContent=t('Enviar solicitud al panel','Send enquiry to the panel');$('#copy-request').textContent=t('Copiar mensaje','Copy message');$('#discard-request').textContent=t('Descartar borrador','Discard draft');
  $('#request-status').textContent=draft.state==='received'?t(`Solicitud recibida por el sistema: ${draft.id}. Pendiente de confirmación del anfitrión.`,`Enquiry received: ${draft.id}. Awaiting host confirmation.`):draft.state==='queued'?t('Solicitud en cola. Se enviará cuando esta página tenga conexión.','Enquiry queued. It will be sent when this page is connected.'):t('Borrador preparado en este dispositivo. Revisa el mensaje antes de enviarlo.','Draft prepared on this device. Review it before sending.');
  const link=$('#whatsapp-link');link.hidden=!config.whatsapp;if(config.whatsapp)link.href=`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(messageFor(draft))}`;
}
$('#request-form').onsubmit=e=>{e.preventDefault();if(draft?.state==='queued'){ $('#request-status').textContent=t('Hay una solicitud pendiente. Descártala antes de preparar otra.','An enquiry is pending. Discard it before preparing another.');return; }const form=new FormData(e.currentTarget);const next={id:crypto.randomUUID(),routeId:form.get('routeId'),date:form.get('date'),people:Number(form.get('people')),language,state:'draft'};if(!validateRequest(next,catalog)){ $('#request-status').textContent=t('Revisa la fecha y el número de personas. Máximo 365 días y 20 personas.','Check date and group size. Maximum 365 days and 20 people.');return;}draft=next;write('draft',draft);track('contact_open',draft.routeId);renderDraft();};
async function sendDraft(){
  if(!draft||draft.state!=='queued'||sending||!navigator.onLine)return;sending=true;const current=draft;
  try{const res=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(current),signal:AbortSignal.timeout(8000)});const data=await res.json();if(draft?.id!==current.id)return;if(res.ok){draft.state='received';write('draft',draft);renderDraft();}else if(res.status===400||res.status===409){draft.state='draft';write('draft',draft);renderDraft();$('#request-status').textContent=data.error;}else $('#request-status').textContent=t('Servidor no disponible. La solicitud sigue en cola.','Server unavailable. Your enquiry remains queued.');
  }catch{if(draft?.id===current.id)$('#request-status').textContent=t('Sin acceso al servidor. Conservamos tu solicitud en cola.','Cannot reach the server. Your enquiry remains queued.');}finally{sending=false;}
}
$('#send-request').onclick=()=>{if(!draft)return;draft.state='queued';write('draft',draft);renderDraft();sendDraft();};
$('#copy-request').onclick=async()=>{try{await navigator.clipboard.writeText($('#request-message').value);$('#request-status').textContent=t('Mensaje copiado. Puedes compartirlo con un operador autorizado.','Message copied. Share it with an authorized operator.');}catch{$('#request-message').focus();$('#request-message').select();$('#request-status').textContent=t('Selecciona y copia el mensaje manualmente.','Select and copy the message manually.');}};
$('#discard-request').onclick=()=>{if(sending){$('#request-status').textContent=t('Espera a que termine el envío.','Wait for the current send to finish.');return;}draft=null;remove('draft');$('#request-actions').hidden=true;$('#request-message').hidden=true;$('#request-status').textContent=t('Borrador local descartado. Las solicitudes ya recibidas permanecen en el servidor.','Local draft discarded. Already received enquiries remain on the server.');};
$('#analytics-consent').checked=consent;
$('#analytics-consent').onchange=e=>{consent=e.target.checked;write('consent',consent);if(consent){tracked.clear();track('route_view');}else{queue=[];remove('events');}};
$('#clear-local').onclick=()=>{if(sending)return;['saved','draft','events','consent','language'].forEach(remove);saved=[];draft=null;queue=[];consent=false;$('#analytics-consent').checked=false;$('#request-actions').hidden=true;$('#request-message').hidden=true;$('#request-message').value='';$('#request-status').textContent=t('Datos locales borrados. La guía descargada y los registros ya enviados no se eliminan.','Local data cleared. Downloaded guide and already sent records remain.');$('#saved-status').textContent='';renderSaved();};
async function saveOffline(){
  if(installing)return;if(!('serviceWorker'in navigator)){ $('#offline-state').textContent=t('Este navegador no admite la guía offline.','This browser does not support offline guides.');return; }
  installing=true;$('#save-offline').disabled=true;$('#offline-state').textContent=t('Descargando la guía y las fotografías. Mantén la conexión…','Downloading guide and photos. Stay connected…');
  try{const response=await fetch('/offline-assets.json',{cache:'no-store'});if(!response.ok)throw new Error();const manifest=await response.json();
    const registration=await navigator.serviceWorker.register('/sw.js');await registration.update();
    const installingWorker=registration.installing||registration.waiting;
    if(installingWorker&&installingWorker.state!=='activated')await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Install timeout')),45000);const check=()=>{if(installingWorker.state==='activated'){clearTimeout(timer);resolve();}else if(installingWorker.state==='redundant'){clearTimeout(timer);reject(new Error('Install failed'));}};installingWorker.addEventListener('statechange',check);check();});
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error()),45000))]);
    // Verify every expected asset, not just the existence of an active worker.
    const cache=await caches.open(manifest.cache);for(const asset of manifest.assets){if(!await cache.match(asset))throw new Error();}
    offlineReady=true;$('#offline-state').textContent=t('Guía lista sin conexión: rutas, actividades y fotos. El mapa de calles y WhatsApp necesitan internet.','Offline guide ready: routes, activities and photos. Street maps and WhatsApp need internet.');
  }catch{$('#offline-state').textContent=t('No se completó la descarga. Mantén internet y vuelve a intentarlo.','Download incomplete. Stay online and try again.');}
  finally{installing=false;$('#save-offline').disabled=false;updateConnection();}
}
$('#save-offline').onclick=saveOffline;
function updateConnection(){$('#connection-state').textContent=navigator.onLine?t('● Con conexión','● Online'):t('○ Sin conexión · modo guía','○ Offline · guide mode');$('#use-ai').disabled=!navigator.onLine||!config.ai;if(!navigator.onLine)$('#ai-state').textContent=t('Planificación por reglas disponible sin señal.','Rules planner available offline.');else $('#ai-state').textContent=config.ai?t('IA disponible · solo se envían preferencias.','AI available · only preferences are sent.'):t('IA pendiente de configuración. Reglas disponibles.','AI not configured. Rules are available.');renderMap();}
async function loadConfig(){try{const res=await fetch('/api/config',{signal:AbortSignal.timeout(5000)});if(res.ok)config=await res.json();}catch{}updateConnection();if(draft)renderDraft();}
window.addEventListener('online',()=>{updateConnection();loadConfig();flush();sendDraft();});window.addEventListener('offline',updateConnection);
setInterval(()=>{flush();sendDraft();},15000);
if(draft&&!catalog.routes.some(r=>r.id===draft.routeId)){draft=null;remove('draft');}
renderLanguage();loadConfig();flush();sendDraft();
// Count an actual exposure, not the default selection before the visitor scrolls.
new IntersectionObserver((entries,observer)=>{if(entries.some(e=>e.isIntersecting)){track('route_view');observer.disconnect();}},{threshold:.15}).observe($('#mapa-ubicaciones'));
if('caches'in window)caches.keys().then(names=>{offlineReady=names.some(n=>n.startsWith('bettertours-'));if(offlineReady)$('#offline-state').textContent=t('Hay una guía descargada en este dispositivo. Pulsa guardar para actualizarla antes del viaje.','A guide is downloaded on this device. Save again to update before travelling.');});
