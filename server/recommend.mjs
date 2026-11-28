import {recommend} from '../public/lib/domain.js';

export function aiConfig() {
  const provider=process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY?'gemini':'openai');
  const model=provider==='gemini'?process.env.GEMINI_MODEL:process.env.OPENAI_MODEL;
  const key=provider==='gemini'?process.env.GEMINI_API_KEY:process.env.OPENAI_API_KEY;
  return {provider,model,configured:['gemini','openai'].includes(provider)&&!!(model&&key)};
}
export function validateAI(result,allowed){
  return result && typeof result.reason==='string' && result.reason.trim().length>0 && result.reason.length<=700 && Array.isArray(result.routeIds) && result.routeIds.length>0 && result.routeIds.length<=allowed.length && new Set(result.routeIds).size===result.routeIds.length && result.routeIds.every(id=>allowed.includes(id));
}
export async function aiRecommend(catalog,p,{fetcher=fetch}={}){
  const config=aiConfig();if(!config.configured)throw new Error('AI_NOT_CONFIGURED');
  const eligible=recommend(catalog,p);const allowed=eligible.map(r=>r.id);
  if(!allowed.length)throw new Error('NO_ELIGIBLE_ROUTES');
  const started=Date.now();
  const instructions='Rank ONLY supplied tourism routes for these preferences. Return best fits first. Never invent prices, schedules, availability, contacts, activities or bookings. Explain briefly (under 600 characters) in requested language using only catalog facts; mention host confirmation. Published offers are not confirmed reservations. Do not claim road optimization or guaranteed harvesting. Interest familia means family traditions, NOT suitability for children. Stop alternatives are not a fixed itinerary. Return JSON with routeIds and reason.';
  const input=JSON.stringify({preferences:p,catalog:eligible.map(({id,name,hours,tags,description,conditions,stopMode})=>({id,name,hours,tags,description,conditions,stopMode}))});
  const schema={type:'object',additionalProperties:false,properties:{routeIds:{type:'array',items:{type:'string',enum:allowed}},reason:{type:'string'}},required:['routeIds','reason']};
  const gemini=config.provider==='gemini';
  const url=gemini?'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(config.model)+':generateContent':'https://api.openai.com/v1/responses';
  const payload=gemini?{systemInstruction:{parts:[{text:instructions}]},contents:[{role:'user',parts:[{text:input}]}],generationConfig:{temperature:0.2,maxOutputTokens:1000,responseMimeType:'application/json',responseJsonSchema:schema}}:{model:config.model,store:false,max_output_tokens:700,instructions,input,text:{format:{type:'json_schema',name:'route_recommendation',strict:true,schema}}};
  const response=await fetcher(url,{method:'POST',signal:AbortSignal.timeout(18000),headers:{'Content-Type':'application/json',...(gemini?{'x-goog-api-key':process.env.GEMINI_API_KEY}:{Authorization:'Bearer '+process.env.OPENAI_API_KEY})},body:JSON.stringify(payload)});
  // Never relay upstream bodies: they may contain request details or credentials.
  if(!response.ok)throw new Error(response.status===429?'AI_QUOTA_EXCEEDED':'AI_HTTP_'+response.status);
  const data=await response.json();
  const output=gemini?(data.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join(''):(data.output||[]).flatMap(o=>o.content||[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');
  let result;try{result=JSON.parse(output);}catch{throw new Error('AI_INVALID_JSON');}
  if(!validateAI(result,allowed))throw new Error('AI_UNGROUNDED_RESULT');
  const usage=gemini?data.usageMetadata:data.usage;
  return {...result,mode:'ai',provider:config.provider,model:config.model,latencyMs:Date.now()-started,usage:usage?{inputTokens:usage.promptTokenCount??usage.input_tokens,outputTokens:usage.candidatesTokenCount??usage.output_tokens}:null};
}

