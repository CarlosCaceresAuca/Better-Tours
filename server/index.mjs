import http from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {timingSafeEqual} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {aggregate,validateEvent,validateRequest,validatePreferences,recommend} from '../public/lib/domain.js';
import {aiRecommend,aiConfig} from './recommend.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const catalog=JSON.parse(await readFile(resolve(root,'public/data/catalog.json'),'utf8'));
const dbPath=process.env.DB_PATH || resolve(root,'data/bettertours.sqlite');
await mkdir(resolve(dbPath,'..'),{recursive:true});
const db=new DatabaseSync(dbPath);
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, sessionId TEXT, routeId TEXT, type TEXT, activityId TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, routeId TEXT, date TEXT, people INTEGER, language TEXT, createdAt INTEGER, status TEXT DEFAULT 'received');`);
const addEvent=db.prepare('INSERT OR IGNORE INTO events VALUES (?,?,?,?,?,?)');
const addRequest=db.prepare('INSERT INTO requests(id,routeId,date,people,language,createdAt) VALUES (?,?,?,?,?,?)');
const prune=()=>{const cutoff=Date.now()-30*86400000; db.prepare('DELETE FROM events WHERE at < ?').run(cutoff); db.prepare('DELETE FROM requests WHERE createdAt < ?').run(cutoff);};
prune(); const cleanup=setInterval(prune,3600000); cleanup.unref();
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
async function body(req){let data='';for await(const chunk of req){data+=chunk; if(Buffer.byteLength(data)>32768)throw Object.assign(new Error('Payload too large'),{status:413});}try{return JSON.parse(data);}catch{throw Object.assign(new Error('Invalid JSON'),{status:400});}}
function authorized(req){const token=process.env.ADMIN_TOKEN;if(!token || token.length<24)return false;const supplied=req.headers.authorization||'';const expected='Bearer '+token;return Buffer.byteLength(supplied)===Buffer.byteLength(expected)&&timingSafeEqual(Buffer.from(supplied),Buffer.from(expected));}
const limits=new Map();
function limited(req,kind,max){const key=(req.socket.remoteAddress||'local')+kind; const now=Date.now(); const old=limits.get(key);if(!old||now>old.until){limits.set(key,{n:1,until:now+60000});return false;}return ++old.n>max;}
setInterval(()=>{for(const[k,v]of limits)if(v.until<Date.now())limits.delete(k);},60000).unref();
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  try{
    const url=new URL(req.url,'http://localhost');const path=url.pathname;
    if(path.startsWith('/api/')){
      const origin=req.headers.origin;
      if(origin && new URL(origin).host!==req.headers.host)return json(res,403,{error:'Origin not allowed'});
      if(req.method==='GET' && path==='/api/config')return json(res,200,{ai:aiConfig().configured,provider:aiConfig().provider,whatsapp:/^\d{8,15}$/.test(process.env.OPERATOR_WHATSAPP||'')&&process.env.OPERATOR_WHATSAPP!=='59170000000'?process.env.OPERATOR_WHATSAPP:null});
      if(req.method==='POST' && path==='/api/events'){
        if(limited(req,'events',60))return json(res,429,{error:'Too many requests'});
        const data=await body(req);if(!data||!Array.isArray(data.events)||data.events.length>50||!data.events.every(e=>validateEvent(e,catalog)))return json(res,400,{error:'Invalid events'});
        db.exec('BEGIN');try{for(const e of data.events)addEvent.run(e.id,e.sessionId,e.routeId,e.type,e.activityId||null,e.at);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
        return json(res,200,{accepted:data.events.map(e=>e.id)});
      }
      if(req.method==='POST' && path==='/api/requests'){
        if(limited(req,'requests',30))return json(res,429,{error:'Too many requests'});
        const r=await body(req);
        if(!r||typeof r!=='object'||Array.isArray(r))return json(res,400,{error:'Invalid request'});
        // Check an existing receipt before the date window: retries stay idempotent next day.
        const existing=typeof r.id==='string'?db.prepare('SELECT * FROM requests WHERE id=?').get(r.id):null;
        if(existing){if(['routeId','date','people','language'].some(k=>existing[k]!==r[k]))return json(res,409,{error:'Receipt already used for different data'});return json(res,200,{id:existing.id,status:existing.status});}
        if(!validateRequest(r,catalog))return json(res,400,{error:'Revisa la fecha (próximos 365 días), ruta y participantes (1–20).'});
        addRequest.run(r.id,r.routeId,r.date,r.people,r.language,Date.now());
        return json(res,201,{id:r.id,status:'received'});
      }
      if(req.method==='POST' && path==='/api/recommend'){
        if(limited(req,'ai',5))return json(res,429,{error:'Espera un minuto antes de consultar de nuevo.'});
        const p=await body(req);if(!validatePreferences(p))return json(res,400,{error:'Invalid preferences'});
        const baseline=recommend(catalog,p).map(r=>r.id);
        if(!aiConfig().configured)return json(res,200,{mode:'rules',routeIds:baseline,reason:p.language==='en'?'AI not configured. Ranked by time and interest.':'IA no configurada. Recomendación por tiempo e interés.'});
        try{return json(res,200,{...await aiRecommend(catalog,p),baseline});}
        catch(error){return json(res,200,{mode:'rules',routeIds:baseline,reason:error.message==='AI_QUOTA_EXCEEDED'?(p.language==='en'?'AI quota reached. Local rules used.':'Cuota de IA agotada. Se aplicaron las reglas locales.'):(p.language==='en'?'AI unavailable or response rejected. Local rules used.':'IA no disponible o respuesta rechazada. Se aplicaron las reglas locales.')});}
      }
      if(path.startsWith('/api/admin/')){
        if(limited(req,'admin',60))return json(res,429,{error:'Too many requests'});
        if(!authorized(req))return json(res,401,{error:'Configura ADMIN_TOKEN (mínimo 24 caracteres) y usa esa clave.'});
        if(req.method==='GET' && path==='/api/admin/metrics'){
          const events=db.prepare('SELECT * FROM events ORDER BY at DESC').all();const requests=db.prepare('SELECT * FROM requests ORDER BY createdAt DESC').all();
          return json(res,200,{generatedAt:Date.now(),retentionDays:30,routes:aggregate(catalog,events,requests),requests,events:events.length});
        }
      }
      return json(res,404,{error:'Not found'});
    }
    if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed'});
    let relative=decodeURIComponent(path);if(relative.endsWith('/'))relative+='index.html';
    const base=resolve(root,'dist');const file=resolve(base,'.'+relative);
    if(!file.startsWith(base+sep))return json(res,403,{error:'Forbidden'});
    let content;try{content=await readFile(file);}catch{return json(res,404,{error:'Not found'});}
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':relative.startsWith('/_astro/')?'public, max-age=31536000, immutable':'no-cache'});res.end(req.method==='HEAD'?undefined:content);
  }catch(error){json(res,error.status||500,{error:error.status?error.message:'Server error'});}
});
server.listen(Number(process.env.PORT||4321),process.env.HOST||'127.0.0.1',()=>console.log(`BetterTours http://${process.env.HOST||'127.0.0.1'}:${process.env.PORT||4321}`));
