export const eventTypes = ['route_view', 'activity_view', 'guide_saved', 'contact_open'];
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function today() { return new Intl.DateTimeFormat('en-CA', {timeZone:'America/La_Paz',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); }
export function validatePreferences(p) {
  return p && [4,6,8].includes(p.hours) && ['vino','cultivo','cultura','gastronomia','familia'].includes(p.interest) && ['es','en'].includes(p.language);
}
export function recommend(catalog, p) {
  if (!validatePreferences(p)) throw new Error('Invalid preferences');
  return catalog.routes.filter(r => Number.isFinite(r.hours) && r.hours>0 && r.hours <= p.hours).map(r => ({route:r, score: r.tags.includes(p.interest) ? 3 : 0})).sort((a,b)=>b.score-a.score || a.route.hours-b.route.hours).map(x=>x.route);
}
export function validateRequest(r, catalog) {
  if (!r || !uuidPattern.test(r.id) || !catalog.routes.some(x=>x.id===r.routeId) || !Number.isInteger(r.people) || r.people<1 || r.people>20 || !['es','en'].includes(r.language)) return false;
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return false;
  const d = new Date(r.date+'T12:00:00Z');
  return !Number.isNaN(+d) && d.toISOString().slice(0,10)===r.date && r.date>=today() && +d-Date.now()<366*86400000;
}
export function validateEvent(e,catalog) {
  const r=catalog.routes.find(r=>r.id===e?.routeId);
  return !!r && uuidPattern.test(e.id) && uuidPattern.test(e.sessionId) && eventTypes.includes(e.type) && (e.type==='activity_view' ? r.activities.some(a=>a.id===e.activityId) : !e.activityId) && Number.isFinite(e.at) && Date.now()-e.at<30*86400000 && e.at-Date.now()<300000;
}
export function aggregate(catalog,events,requests) {
  return catalog.routes.map(r=>{
    const rows=events.filter(e=>e.routeId===r.id);
    const sessions=new Set(rows.filter(e=>e.type==='route_view').map(e=>e.sessionId));
    const contacts=new Set(rows.filter(e=>e.type==='contact_open' && sessions.has(e.sessionId)).map(e=>e.sessionId));
    return {id:r.id,name:r.name,views:sessions.size,saves:new Set(rows.filter(e=>e.type==='guide_saved').map(e=>e.sessionId)).size,contacts:contacts.size,contactRate:sessions.size?Math.round(contacts.size/sessions.size*100):null,requests:requests.filter(q=>q.routeId===r.id).length,activities:r.activities.map(a=>({name:a.name,views:new Set(rows.filter(e=>e.type==='activity_view'&&e.activityId===a.id).map(e=>e.sessionId)).size}))};
  });
}
