function imageUrl(e){return e.imageUrl||'/static/rutasync/images/'+encodeURIComponent(e.image)}
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={draft:'Borrador',pending:'Pendiente',confirmed:'Confirmada',rejected:'Rechazada',alternative:'Alternativa propuesta',cancelled:'Cancelada',adjustments:'Requiere ajustes',coordinating:'En coordinación'};
const cats={bodega:'Bodega',destileria:'Destilería',restaurante:'Gastronomía',huerta:'Agroturismo',agencia:'Agencia',transporte:'Transporte',finca:'Viñedo',vinoteca:'Vinoteca'};
const badge=s=>'<span class="badge '+esc(s)+'">'+esc(labels[s]||s)+'</span>';
const bs=v=>new Intl.NumberFormat('es-BO',{style:'currency',currency:'BOB'}).format(Number(v||0));
let user=null,db={establishments:[],trips:[],requests:[]},activeTrip=null,view='directory',resultIds=null,category='',busy=false,formHandler=null;
const titles={directory:'Asistente y directorio',trips:'Experiencias grupales',availability:'Disponibilidad',requests:'Solicitudes',costs:'Paquetes y costos',reports:'Reportes'};
const est=id=>db.establishments.find(x=>x.id===Number(id));
const trip=id=>db.trips.find(x=>x.id===Number(id));
const isAgency=()=>user?.role==='agency'||user?.role==='admin';
const isHost=()=>user?.role==='host'||user?.role==='admin';
const ownEst=()=>db.establishments.filter(e=>user?.role==='admin'||e.ownerId===user?.organizationId);
const tomorrow=()=>{const d=new Date((db.today||new Date().toISOString().slice(0,10))+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)};
function notice(text){$('#notice').textContent=text;$('#notice').hidden=!text;}
function csrf(){return document.cookie.split('; ').find(c=>c.startsWith('csrftoken='))?.split('=').slice(1).join('=')||'';}
async function api(path,body){
  if(!navigator.onLine)throw Error('Sin conexión. Puedes preparar un borrador local, pero no confirmar cupos.');
  const r=await fetch('/api/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:body?{'Content-Type':'application/json','X-CSRFToken':csrf()}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(23000)});
  let d;try{d=await r.json()}catch{throw Error('El servidor no pudo responder. Actualiza la página.')}
  if(r.status===401){clearPrivate();showLogin()}
  if(!r.ok)throw Error(d.error||'No fue posible completar la operación.');
  return d;
}
const authChannel='BroadcastChannel' in window?new BroadcastChannel('rutasync-auth'):null;
if(authChannel)authChannel.onmessage=e=>{if(e.data==='logout'){clearPrivate();user=null;db={establishments:[],trips:[],requests:[]};document.querySelectorAll('.view').forEach(n=>n.hidden=true);showLogin()}else if(e.data==='login')boot()};
function clearPrivate(){for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith('rs:'))sessionStorage.removeItem(k)}}
function showLogin(){$('#app').hidden=true;$('#login-screen').hidden=false;}
async function boot(){
  try{const s=await api('session');if(!s.user){clearPrivate();showLogin();return}user=s.user;
    if(sessionStorage.getItem('rs:user')!==String(user.id))clearPrivate();
    sessionStorage.setItem('rs:user',user.id);$('#login-screen').hidden=true;$('#app').hidden=false;
    $('#org-name').textContent=user.organization;$('#role-label').textContent={agency:'Agencia de turismo',host:'Cuenta de anfitrión',admin:'Administración'}[user.role];$('#avatar').textContent=user.name[0].toUpperCase();
    document.querySelectorAll('.agency-only').forEach(n=>n.hidden=!isAgency());document.querySelectorAll('.host-only').forEach(n=>n.hidden=!isHost());$('#admin-link').hidden=user.role!=='admin';
    $('#ai-label').textContent=s.ai?'Gemini + tu directorio':'Búsqueda local disponible';
    await refresh();showView('directory');
    const cachedDraft=sessionStorage.getItem('rs:draft');
    if(cachedDraft)notice('Hay un borrador local pendiente. Pulsa Crear experiencia para revisarlo y guardarlo con conexión.');
  }catch(e){showLogin();$('#login-error').textContent=e.message}
}
async function refresh(){
  db=await api('data');if(!trip(activeTrip))activeTrip=db.trips[0]?.id||null;
  $('#last-sync').textContent='Actualizado '+new Date(db.syncedAt).toLocaleTimeString('es-BO',{hour:'2-digit',minute:'2-digit'});
  $('#pending-badge').textContent=db.requests.filter(r=>r.state==='pending').length;
  renderCards();renderTrips();renderAvailability();renderRequests();renderCosts();renderReports();
}
async function loginForm(username,password){$('#login-error').textContent='';try{await api('login',{username,password});await boot();authChannel?.postMessage('login')}catch(e){$('#login-error').textContent=e.message}}
$('#login-form').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));loginForm(d.username,d.password)};
$('#logout').onclick=async()=>{try{await api('logout',{})}catch(e){notice('No se pudo cerrar la sesión del servidor. Recupera conexión e inténtalo de nuevo.');return}authChannel?.postMessage('logout');clearPrivate();user=null;db={establishments:[],trips:[],requests:[]};$('#cards').replaceChildren();$('#chat-log').replaceChildren();resultIds=null;showLogin()};
function showView(name){view=name;document.querySelectorAll('.view').forEach(n=>n.hidden=n.id!=='view-'+name);document.querySelectorAll('[data-view]').forEach(n=>n.classList.toggle('active',n.dataset.view===name));$('#page-title').textContent=titles[name];$('#welcome').textContent={directory:'Conecta las piezas de tu recorrido.',trips:'Cada parada, en el momento correcto.',availability:'Una agenda clara para coordinar mejor.',requests:'Todo listo empieza con una respuesta.',costs:'Diseña experiencias con valor.',reports:'Entiende cómo avanza tu operación.'}[name];$('#page-subtitle').textContent={directory:'Encuentra proveedores, consulta sus datos y coordina cada parada desde un mismo lugar.',trips:'Organiza tu grupo, revisa compatibilidad y solicita la confirmación de cada anfitrión.',availability:'Horarios declarados por los anfitriones. Los cupos se asignan al confirmar.',requests:'Acepta, rechaza o propón otro horario. Cada respuesta queda registrada.',costs:'Costos y rentabilidad estimada, visibles solo para tu agencia.',reports:'Indicadores de coordinación derivados de tus registros. Confirmaciones no son visitas realizadas.'}[name];notice('')}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>showView(b.dataset.view));
document.querySelectorAll('[data-refresh]').forEach(b=>b.onclick=()=>refresh().catch(e=>notice(e.message)));
function resetSearch(){category='';resultIds=null;$('#directory-search').value='';$('#results-title').innerHTML='Directorio de establecimientos <span id="result-count"></span>';$('#results-note').textContent='Información a mano, decisiones en tus manos.';document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===''));renderCards()}
$('#reset-search').onclick=resetSearch;$('#empty-reset').onclick=resetSearch;
document.querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{category=b.dataset.category;document.querySelectorAll('[data-category]').forEach(x=>x.classList.toggle('active',x===b));renderCards()});
$('#directory-search').oninput=renderCards;
function renderCards(){
  const q=$('#directory-search').value.toLowerCase();
  let records=db.establishments.filter(e=>(resultIds===null||resultIds.includes(e.id))&&(!category||(category==='bodega'?['bodega','destileria','vinoteca'].includes(e.category):category==='huerta'?['huerta','finca'].includes(e.category):category==='transporte'?['transporte','bicicletas'].includes(e.category):e.category===category))&&(!q||[e.name,e.area,e.service,...e.tags].join(' ').toLowerCase().includes(q)));
  if(resultIds)records.sort((a,b)=>resultIds.indexOf(a.id)-resultIds.indexOf(b.id));
  $('#result-count').textContent=records.length;$('#empty-results').hidden=!!records.length;
  $('#cards').innerHTML=records.map(e=>'<article class="card" id="record-'+e.id+'"><div class="card-media">'+(e.image?'<img src="'+esc(imageUrl(e))+'" alt="Imagen referencial" loading="lazy">':'')+'<span class="card-category">'+esc(cats[e.category]||(e.category==='bicicletas'?'Transporte':e.category))+'</span><span class="card-demo">'+(e.provenance==='demo'?'DEMO':e.provenance==='reference'?'REFERENCIA':'REGISTRADO')+'</span></div><div class="card-body"><h3>'+esc(e.name)+'</h3><p class="card-area">⌖ '+esc(e.area)+'</p><p class="card-desc">'+esc(e.service)+'</p><div class="card-tags">'+e.tags.slice(0,3).map(t=>'<span class="tag">'+esc(t)+'</span>').join('')+'</div><div class="card-status '+(!e.slots.length?'unknown':'')+'">'+(e.slots.length?'▦ Horarios declarados · por confirmar':'◷ Disponibilidad por consultar')+'</div><div class="card-actions"><button class="secondary" data-detail="'+e.id+'">Ver ficha y contacto</button>'+(isAgency()?'<button class="add-card" data-add="'+e.id+'" aria-label="Añadir '+esc(e.name)+' a una experiencia">＋</button>':'')+'</div></div></article>').join('');
}
function appendChat(text,who='assistant'){const n=document.createElement('div');n.className=who+'-message';n.textContent=text;$('#chat-log').append(n);$('#chat-log').scrollTop=$('#chat-log').scrollHeight}
async function runSearch(query){
  if(busy)return;busy=true;$('#chat-send').disabled=true;appendChat(query,'user');
  try{const r=await api('assistant',{query,useAI:$('#use-ai').checked});resultIds=r.ids;category='';$('#directory-search').value='';document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===''));appendChat(r.message);
    $('#results-title').innerHTML='Resultados de tu consulta <span id="result-count"></span>';$('#results-note').textContent=(r.mode==='gemini'?'Interpretado con Gemini':'Búsqueda local')+' · '+query;renderCards();$('#chat-query').value='';
    if(r.intent==='itineraries'&&isAgency()){const b=document.createElement('button');b.className='secondary';b.textContent='Abrir mis experiencias';b.onclick=()=>showView('trips');$('#chat-log').append(b)}
    else $('#cards').scrollIntoView({behavior:'smooth',block:'nearest'});
  }catch(e){appendChat(e.message)}finally{busy=false;$('#chat-send').disabled=false}
}
$('#chat-form').onsubmit=e=>{e.preventDefault();runSearch($('#chat-query').value.trim())};document.querySelectorAll('[data-query]').forEach(b=>b.onclick=()=>runSearch(b.dataset.query));
const option=(value,label,selected=false)=>'<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
function field(label,name,value='',type='text',extra=''){return '<label>'+esc(label)+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>'}
function select(label,name,options){return '<label>'+esc(label)+'<select name="'+name+'">'+options+'</select></label>'}
function form(title,fields,handler,button='Guardar'){
  $('#detail-dialog').close();$('#form-title').textContent=title;$('#form-fields').innerHTML=fields;$('#form-error').textContent='';$('#form-submit').textContent=button;formHandler=handler;$('#form-dialog').showModal();
}
$('#dynamic-form').onsubmit=async e=>{e.preventDefault();$('#form-submit').disabled=true;$('#form-error').textContent='';try{await formHandler(Object.fromEntries(new FormData(e.currentTarget)));$('#form-dialog').close()}catch(err){$('#form-error').textContent=err.message}finally{$('#form-submit').disabled=false}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)b.closest('dialog').close();const detail=e.target.closest('[data-detail]');if(detail)openDetail(Number(detail.dataset.detail));const add=e.target.closest('[data-add]');if(add)addStop(Number(add.dataset.add))});
async function mutate(d){const r=await api('action',d);if(r.tripId)activeTrip=r.tripId;await refresh();return r}
function newTrip(){
  let draft={};try{draft=JSON.parse(sessionStorage.getItem('rs:draft')||'{}')}catch{}
  form('Crear experiencia grupal',field('Nombre del grupo','name',draft.name||'','text','required maxlength="160"')+'<div class="form-grid">'+field('Fecha','date',draft.date||tomorrow(),'date','required min="'+db.today+'"')+field('Participantes','people',draft.people||18,'number','min="1" max="200" required')+'</div><p class="form-hint">Primero define el grupo. Después añade las paradas desde el directorio.</p>',async d=>{
    if(!navigator.onLine){sessionStorage.setItem('rs:draft',JSON.stringify(d));notice('Borrador guardado en esta pestaña. Conecta y revísalo para enviarlo.');return}
    await mutate({action:'create_trip',...d});sessionStorage.removeItem('rs:draft');showView('trips')
  },navigator.onLine?'Crear grupo':'Guardar borrador local')
}
$('#new-trip').onclick=newTrip;
function openDetail(id){
  const e=est(id);if(!e)return;
  const t=trip(activeTrip);const date=t?.date||tomorrow();const slots=e.slots.filter(s=>s.date===date);
  $('#detail-content').innerHTML='<div class="dialog-top"><div><p class="eyebrow">'+esc(e.provenance==='demo'?'ESTABLECIMIENTO DE DEMOSTRACIÓN':e.provenance==='reference'?'REFERENCIA PÚBLICA · SIN CONVENIO':'ESTABLECIMIENTO REGISTRADO')+'</p><h2>'+esc(e.name)+'</h2></div><button data-close aria-label="Cerrar">×</button></div>'+(e.image?'<img class="detail-photo" src="'+esc(imageUrl(e))+'" alt="Fotografía ilustrativa">':'')+'<p>'+esc(e.area)+'</p><p class="detail-description">'+esc(e.description)+'</p><dl class="detail-facts"><div><dt>Servicio</dt><dd>'+esc(e.service)+'</dd></div><div><dt>Duración registrada</dt><dd>'+(e.provenance==='reference'?'Por confirmar':e.duration+' minutos')+'</dd></div><div><dt>Tarifa por persona</dt><dd>'+(e.price===null?'Por consultar':bs(e.price)+(e.provenance==='demo'?' · demo':''))+'</dd></div><div><dt>Estado del registro</dt><dd>'+(e.provenance==='reference'?'Oferta documental':e.provenance==='demo'?'Datos de demostración':'Registrado por anfitrión')+'</dd></div></dl><div class="detail-contact"><strong>Contacto del establecimiento</strong><p>'+esc(e.contact||'No hay un contacto autorizado registrado.')+'</p>'+(e.contact?'<button id="copy-contact" class="ghost">Copiar contacto</button>':'')+(e.sourceUrl.startsWith('https://')?'<a class="ghost" href="'+esc(e.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Consultar fuente pública</a>':'')+'</div><h3>Franjas para '+esc(date)+'</h3><p class="form-hint">'+(t?'Fecha del grupo seleccionado.':'Crea un grupo para consultar su fecha.')+' Cupos sujetos a confirmación.</p>'+ (slots.length?slots.map(s=>'<p class="trip-meta">'+esc(s.start+'–'+s.end)+' · '+(s.blocked?'Bloqueada':s.available+' de '+s.capacity+' cupos libres')+'</p>').join(''):'<p>Por consultar: no hay disponibilidad declarada para esa fecha.</p>')+'<div class="dialog-actions">'+(isHost()&&(e.ownerId===user.organizationId||user.role==='admin')?'<button id="edit-est" class="secondary">Editar ficha</button>':'')+(isAgency()?'<button class="primary" data-add="'+e.id+'">Añadir a una experiencia</button>':'')+'</div>';
  $('#detail-dialog').showModal();
  if($('#copy-contact'))$('#copy-contact').onclick=async()=>{try{await navigator.clipboard.writeText(e.contact);$('#copy-contact').textContent='Contacto copiado'}catch{$('#copy-contact').textContent='Selecciona el contacto y cópialo manualmente'}};
  if($('#edit-est'))$('#edit-est').onclick=()=>estForm(e);
}
function slotOptions(e,t,current){const slots=e.slots.filter(s=>s.date===t.date);return option('','Por consultar · sin franja')+slots.map(s=>option(s.id,s.start+'–'+s.end+' · '+(s.blocked?'bloqueada':s.available+' cupos'),s.id===current)).join('')}
function addStop(id){
  const e=est(id);const trips=db.trips.filter(t=>t.status!=='cancelled');
  if(!trips.length){newTrip();return}
  let t=trip(activeTrip);if(!t||t.status==='cancelled')t=trips[0];
  const first=e.slots.find(s=>s.date===t.date&&!s.blocked);
  form('Añadir '+e.name,select('Experiencia','tripId',trips.map(x=>option(x.id,x.name+' · '+x.people+' personas · '+x.date,x.id===t.id)).join(''))+select('Franja declarada','slotId',slotOptions(e,t,first?.id))+'<div class="form-grid">'+field('Hora de llegada','start',first?.start||'09:00','time','required')+field('Duración (min)','duration',e.duration,'number','min="5" max="720" required')+field('Traslado desde la parada anterior (min, estimado)','travel',20,'number','min="0" max="360" required')+'</div><p class="form-hint">Añadir una parada no reserva cupos. Si cambias un recorrido, sus paradas vuelven a borrador para reconfirmar.</p>',async d=>{const t=trip(d.tripId);await mutate({action:'add_stop',...d,establishmentId:e.id,revision:t.revision});showView('trips')},'Añadir parada');
  $('#dynamic-form [name=tripId]').onchange=ev=>{const t=trip(ev.target.value);$('#dynamic-form [name=slotId]').innerHTML=slotOptions(e,t,null)};
  $('#dynamic-form [name=slotId]').onchange=ev=>{const s=e.slots.find(s=>s.id===Number(ev.target.value));if(s)$('#dynamic-form [name=start]').value=s.start};
}
function renderTrips(){
  $('#trip-list').innerHTML=db.trips.length?db.trips.map(t=>'<button class="trip-tile '+(t.id===activeTrip?'active':'')+'" data-trip="'+t.id+'"><strong>'+esc(t.name)+'</strong><small>'+esc(t.date)+' · '+t.people+' personas</small>'+badge(t.status)+'</button>').join(''):'<div class="empty"><h3>Aún no hay grupos</h3><p>Crea tu primera experiencia para coordinar sus paradas.</p></div>';
  document.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>{activeTrip=Number(b.dataset.trip);renderTrips()});
  const t=trip(activeTrip);if(!t){$('#trip-detail').innerHTML='<div class="empty"><h3>Selecciona o crea un grupo</h3></div>';return}
  const cancelled=t.status==='cancelled';
  $('#trip-detail').innerHTML='<div class="trip-header"><div><p class="eyebrow">EXPERIENCIA · VERSIÓN '+t.revision+'</p><h2>'+esc(t.name)+'</h2><p class="trip-meta">'+esc(t.date)+' · '+t.people+' participantes</p></div>'+badge(t.status)+'</div><strong>'+t.confirmed+' de '+t.stops.length+' establecimientos confirmados</strong><div class="confirmation-progress"><div style="width:'+(t.stops.length?t.confirmed/t.stops.length*100:0)+'%"></div></div>'+(t.conflicts.length?'<div class="conflict-list"><strong>Revisa antes de solicitar</strong><ul>'+t.conflicts.map(c=>'<li>'+esc(est(t.stops.find(s=>s.id===c.stopId)?.establishmentId)?.name||'Parada')+': '+esc(c.message)+'</li>').join('')+'</ul></div>':'')+(t.stops.length?t.stops.map((s,i)=>'<div class="stop"><div class="stop-time">'+esc(s.start)+'</div><div><h3>'+esc(s.name)+'</h3><p>'+esc(s.service)+' · '+s.duration+' min</p><p>Traslado previo estimado: '+s.travel+' min'+(s.demo?' · Datos demo':'')+'</p>'+badge(s.state)+(s.note?'<p>'+esc(s.note)+'</p>':'')+(s.alternative?'<p>Alternativa: '+esc(s.alternative.date+' '+s.alternative.start)+'</p>':'')+(!cancelled?'<div class="button-row"><button data-edit-stop="'+s.id+'">Editar horario</button>'+(i?'<button data-up="'+s.id+'">Subir parada</button>':'')+'<button data-remove="'+s.id+'">Retirar</button>'+(s.alternative?'<button data-accept="'+s.id+'">Aceptar alternativa</button>':'')+'</div>':'')+'</div></div>').join(''):'<div class="empty"><h3>Tu recorrido está por comenzar</h3><p>Añade servicios desde las fichas del directorio.</p></div>')+'<div class="button-row trip-actions">'+(!cancelled?'<button id="send-trip" class="primary">Enviar solicitudes</button><button id="add-from-directory" class="secondary">Añadir parada</button><button id="edit-group" class="ghost">Editar grupo</button>':'')+'<a class="secondary" href="/api/trips/'+t.id+'/pdf" target="_blank">Descargar PDF</a><button id="save-offline" class="ghost">Guardar consulta offline</button>'+(!cancelled?'<button id="cancel-trip" class="ghost danger">Cancelar recorrido</button>':'')+'</div><details class="history"><summary>Historial de coordinación</summary>'+t.history.map(h=>'<p>v'+h.revision+' · '+esc(new Date(h.at).toLocaleString('es-BO'))+' · '+esc(h.action)+'</p>').join('')+'</details>';
  if(!cancelled){
    $('#send-trip').onclick=async()=>{try{await mutate({action:'send',tripId:t.id,revision:t.revision});notice('Solicitudes enviadas. Los anfitriones deben responder desde sus cuentas.')}catch(e){notice(e.message)}};
    $('#add-from-directory').onclick=()=>{showView('directory');notice('Grupo seleccionado: '+t.name+'. Usa el botón + de cualquier ficha.')};
    $('#edit-group').onclick=()=>form('Editar grupo',field('Nombre','name',t.name,'text','required maxlength="160"')+'<div class="form-grid">'+field('Fecha','date',t.date,'date','required')+field('Participantes','people',t.people,'number','min="1" max="200" required')+'</div><p class="form-hint">Se liberan los cupos y todas las paradas requieren reconfirmación.</p>',async d=>mutate({action:'edit_trip',tripId:t.id,revision:t.revision,...d}));
    $('#cancel-trip').onclick=()=>form('Cancelar recorrido','<p>Se cancelará '+esc(t.name)+' y se liberarán todos sus cupos. El historial se conserva.</p>',async()=>mutate({action:'cancel',tripId:t.id,revision:t.revision}),'Confirmar cancelación');
    document.querySelectorAll('[data-edit-stop]').forEach(b=>b.onclick=()=>editStop(t,t.stops.find(s=>s.id===Number(b.dataset.editStop))));
    document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>form('Retirar parada','<p>Esta modificación requiere reconfirmar el recorrido.</p>',async()=>mutate({action:'remove_stop',tripId:t.id,revision:t.revision,stopId:Number(b.dataset.remove)}),'Retirar parada'));
    document.querySelectorAll('[data-up]').forEach(b=>b.onclick=async()=>{const ids=t.stops.map(s=>s.id),i=ids.indexOf(Number(b.dataset.up));[ids[i-1],ids[i]]=[ids[i],ids[i-1]];try{await mutate({action:'reorder',tripId:t.id,revision:t.revision,ids})}catch(e){notice(e.message)}});
    document.querySelectorAll('[data-accept]').forEach(b=>b.onclick=async()=>{try{await mutate({action:'accept_alternative',tripId:t.id,revision:t.revision,stopId:Number(b.dataset.accept)});notice('Alternativa aplicada al borrador. Revisa horarios y vuelve a enviar solicitudes.')}catch(e){notice(e.message)}});
  }
  $('#save-offline').onclick=()=>saveOffline(t);
}
function editStop(t,s){
  const e=est(s.establishmentId);
  form('Editar parada',select('Franja disponible','slotId',slotOptions(e,t,s.slotId))+'<div class="form-grid">'+field('Hora de llegada','start',s.start,'time','required')+field('Duración (min)','duration',s.duration,'number','required min="5" max="720"')+field('Traslado previo estimado (min)','travel',s.travel,'number','required min="0" max="360"')+'</div>',async d=>mutate({action:'edit_stop',tripId:t.id,revision:t.revision,stopId:s.id,...d}));
}
function renderAvailability(){
  const current=$('#availability-est').value;const list=isHost()&&!isAgency()?ownEst():db.establishments;
  $('#availability-est').innerHTML=option('','Todos')+list.map(e=>option(e.id,e.name,String(e.id)===current)).join('');
  if(!$('#availability-date').value)$('#availability-date').value=tomorrow();
  const selected=$('#availability-est').value,date=$('#availability-date').value;
  const rows=list.filter(e=>!selected||e.id===Number(selected)).flatMap(e=>e.slots.filter(s=>s.date===date).map(s=>({e,s})));
  $('#availability-list').innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Establecimiento</th><th>Franja</th><th>Cupos libres / total</th><th>Estado</th><th></th></tr></thead><tbody>'+rows.map(({e,s})=>'<tr><td>'+esc(e.name)+'<small>'+esc(e.service)+'</small></td><td>'+esc(s.start+'–'+s.end)+'</td><td>'+s.available+' / '+s.capacity+'</td><td>'+badge(s.blocked?'cancelled':'draft')+'<small>'+(s.blocked?'Bloqueada':'Declarada, requiere confirmación')+'</small></td><td>'+(isHost()&&(user.role==='admin'||e.ownerId===user.organizationId)?'<button class="ghost" data-block="'+s.id+'" data-est="'+e.id+'">'+(s.blocked?'Habilitar':'Bloquear')+'</button>':'<button class="ghost" data-detail="'+e.id+'">Ver ficha</button>')+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty"><h3>Sin franjas declaradas para esta fecha</h3><p>La ausencia de horarios significa “por consultar”, no disponibilidad garantizada.</p></div>';
  document.querySelectorAll('[data-block]').forEach(b=>b.onclick=async()=>{try{await mutate({action:'block_slot',slotId:Number(b.dataset.block),establishmentId:Number(b.dataset.est)})}catch(e){notice(e.message)}});
}
$('#availability-date').onchange=renderAvailability;$('#availability-est').onchange=renderAvailability;
$('#new-slot').onclick=()=>{const list=ownEst();if(!list.length){notice('Registra primero un establecimiento.');return}form('Abrir disponibilidad',select('Establecimiento','establishmentId',list.map(e=>option(e.id,e.name)).join(''))+field('Fecha','date',$('#availability-date').value||tomorrow(),'date','required')+'<div class="form-grid">'+field('Desde','start','08:00','time','required')+field('Hasta','end','18:00','time','required')+field('Capacidad total de la franja','capacity',24,'number','min="1" max="500" required')+'</div><p class="form-hint">Los cupos se comparten entre todas las visitas confirmadas de esta franja. No se permiten franjas superpuestas.</p>',async d=>mutate({action:'slot',...d}))};
function renderRequests(){
  $('#requests-list').innerHTML=db.requests.length?db.requests.map(r=>'<article class="request-row"><div><strong>'+esc(r.name)+'</strong> '+badge(r.state)+'<p>'+esc(r.tripName)+' · '+r.people+' personas · '+esc(r.date)+' a las '+esc(r.start)+'</p><p>'+esc(r.agency)+' · versión '+r.revision+'</p>'+(r.note?'<p>'+esc(r.note)+'</p>':'')+'</div>'+(isHost()&&r.state==='pending'?'<div class="button-row"><button class="primary" data-respond="'+r.id+'" data-decision="confirmed">Confirmar</button><button class="secondary" data-respond="'+r.id+'" data-decision="alternative">Otro horario</button><button class="ghost danger" data-respond="'+r.id+'" data-decision="rejected">Rechazar</button></div>':'')+'</article>').join(''):'<div class="empty"><h3>No hay solicitudes todavía</h3><p>Al enviar un itinerario, cada anfitrión recibe su propia solicitud.</p></div>';
  document.querySelectorAll('[data-respond]').forEach(b=>b.onclick=()=>{const r=db.requests.find(r=>r.id===Number(b.dataset.respond)),decision=b.dataset.decision;const e=est(r.establishmentId);
    form(decision==='confirmed'?'Confirmar visita':decision==='rejected'?'Rechazar solicitud':'Proponer otro horario','<p class="form-hint">'+esc(r.tripName)+' · '+r.people+' personas · '+esc(r.date+' '+r.start)+'</p>'+(decision==='alternative'?select('Franja alternativa','slotId',e.slots.filter(s=>!s.blocked).map(s=>option(s.id,s.date+' '+s.start+'–'+s.end+' · '+s.available+' cupos')).join('')):'')+'<label>'+(decision==='rejected'?'Motivo (obligatorio)':'Nota para la agencia')+'<textarea name="note" maxlength="500" '+(decision==='rejected'?'required':'')+'></textarea></label><p class="form-hint">Al confirmar se verifica capacidad nuevamente y se asignan los cupos.</p>',async d=>mutate({action:'respond',stopId:r.id,revision:r.revision,decision,...d}),decision==='confirmed'?'Confirmar visita':'Enviar respuesta')
  });
}
function renderCosts(){
  $('#costs-list').innerHTML=db.trips.length?db.trips.map(t=>'<div class="panel cost-panel"><div class="section-toolbar"><div><h2>'+esc(t.name)+'</h2><p>'+t.people+' personas · '+esc(t.date)+'</p></div>'+badge(t.status)+'</div><div class="cost-numbers"><div><small>Costo estimado del grupo</small><strong>'+bs(t.costs.total)+'</strong></div><div><small>Precio de venta</small><strong>'+bs(t.costs.sale)+'</strong></div><div><small>Utilidad estimada</small><strong>'+bs(t.costs.profit)+'</strong></div><div><small>Margen sobre ventas</small><strong>'+(t.costs.margin===null?'—':t.costs.margin+'%')+'</strong></div></div><p class="form-hint">Venta por persona: '+bs(t.costs.perPerson)+'. Costos fijos: '+bs(t.costs.fixed)+'. '+(t.costs.incomplete?'Hay tarifas pendientes: el costo está incompleto.':'Calculado con las tarifas registradas al añadir las paradas.')+'</p>'+(t.status!=='cancelled'?'<button class="secondary" data-cost="'+t.id+'">Editar precio y costos fijos</button>':'')+'</div>').join(''):'<div class="panel empty"><h3>Crea un grupo para calcular sus costos</h3></div>';
  document.querySelectorAll('[data-cost]').forEach(b=>b.onclick=()=>{const t=trip(b.dataset.cost);form('Costos de '+t.name,field('Costos fijos totales: transporte y adicionales (Bs)','fixed',t.costs.fixed,'number','min="0" max="99999999" step=".01" required')+field('Precio de venta total del grupo (Bs)','sale',t.costs.sale,'number','min="0" max="99999999" step=".01" required')+'<p class="form-hint">Costo = tarifas por persona × participantes + costos fijos. Margen = utilidad / precio de venta. No es recargo sobre costo.</p>',async d=>mutate({action:'costs',tripId:t.id,revision:t.revision,...d}))});
}
function renderReports(){
  const pending=db.requests.filter(r=>r.state==='pending'),confirmed=db.requests.filter(r=>r.state==='confirmed'),rejected=db.requests.filter(r=>r.state==='rejected');
  const times=db.requests.filter(r=>r.respondedAt&&r.requestedAt).map(r=>(new Date(r.respondedAt)-new Date(r.requestedAt))/60000);
  const average=times.length?Math.round(times.reduce((a,b)=>a+b,0)/times.length):null;
  $('#reports').innerHTML='<div class="stats-grid">'+[[db.requests.length,'Solicitudes vigentes'],[pending.length,'Pendientes de respuesta'],[confirmed.length,'Paradas confirmadas'],[rejected.length,'Rechazadas']].map(([n,label])=>'<div class="stat"><strong>'+n+'</strong><span>'+label+'</span></div>').join('')+'</div><div class="panel"><h2>Coordinación, en contexto</h2><div class="cost-numbers"><div><small>Respuesta media, solicitudes respondidas</small><strong>'+(average===null?'Sin datos':average+' min')+'</strong></div>'+(isAgency()?'<div><small>Experiencias completamente confirmadas</small><strong>'+db.trips.filter(t=>t.status==='confirmed').length+'</strong></div><div><small>Conflictos actuales detectados</small><strong>'+db.trips.filter(t=>t.status!=='cancelled').reduce((n,t)=>n+t.conflicts.length,0)+'</strong></div>':'')+'</div><p class="form-hint">Los conteos describen el estado actual de las solicitudes accesibles a tu organización, no eventos acumulados ni visitas realizadas. El tiempo medio usa envío y respuesta de la revisión vigente; no incluye pendientes.</p><h3>Pendientes por atender</h3>'+ (pending.length?pending.map(r=>'<p class="trip-meta">'+esc(r.name)+' · '+Math.max(0,Math.floor((Date.now()-new Date(r.requestedAt))/3600000))+' h pendiente · '+esc(r.tripName)+'</p>').join(''):'<p class="trip-meta">No hay solicitudes pendientes.</p>')+'</div>';
}
function estForm(e={}){
  form(e.id?'Editar establecimiento':'Registrar establecimiento',field('Nombre','name',e.name||'','text','required maxlength="160"')+select('Tipo de servicio','category',Object.entries(cats).map(([k,v])=>option(k,v,k===e.category)).join(''))+field('Zona / ubicación','area',e.area||'','text','required maxlength="200"')+field('Servicio ofrecido','service',e.service||'','text','required maxlength="160"')+'<div class="form-grid">'+field('Duración (min)','duration',e.duration||60,'number','required min="5" max="720"')+field('Tarifa por persona (Bs), opcional','price',e.price??'','number','min="0" max="99999999" step=".01"')+'</div>'+field('Contacto autorizado para agencias','contact',e.contact||'','text','maxlength="160"')+field('Palabras clave separadas por comas','tags',(e.tags||[]).join(', '),'text','maxlength="300"')+'<label>Descripción<textarea name="description" maxlength="1000">'+esc(e.description||'')+'</textarea></label><p class="form-hint">Solo registra información y contactos que tengas autorización para compartir con las agencias.</p>',async d=>mutate({action:'establishment',id:e.id,...d}));
}
$('#register-est').onclick=()=>estForm();
async function saveOffline(t){
  try{
    if(!('serviceWorker'in navigator))throw Error('Este navegador no admite consulta offline.');
    const reg=await navigator.serviceWorker.register('/sw.js');await reg.update();
    await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('No se completó la descarga.')),20000))]);
    const cache=await caches.open('rutasync-offline-v1');
    for(const path of ['/offline/','/static/rutasync/offline.js','/static/rutasync/app.css','/static/rutasync/outfit.woff2'])if(!await cache.match(path))await cache.add(path);
    const snapshot={userId:user.id,organization:user.organization,savedAt:new Date().toISOString(),trip:{id:t.id,name:t.name,date:t.date,people:t.people,revision:t.revision,status:t.status,stops:t.stops.map(({name,start,duration,travel,state,service})=>({name,start,duration,travel,state,service}))}};
    sessionStorage.setItem('rs:snapshot',JSON.stringify(snapshot));
    notice('Consulta guardada en esta pestaña. Sin conexión abre /offline/. No incluye costos privados y se borra al cerrar sesión. La disponibilidad requiere conexión.');
  }catch(e){notice(e.message)}
}
function connection(){$('#connection').textContent=navigator.onLine?'Con conexión':'Sin conexión';$('#connection').style.color=navigator.onLine?'':'#9a742f';if(!navigator.onLine)notice('Sin conexión: la información en pantalla puede estar desactualizada. No se permiten envíos ni confirmaciones. Puedes preparar un grupo como borrador.')}
window.addEventListener('offline',connection);window.addEventListener('online',()=>{connection();if(user)refresh().catch(e=>notice(e.message))});
connection();boot();

