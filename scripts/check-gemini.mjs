// Diagnostic only: never print the key, raw provider error or request headers.
const key=process.env.GEMINI_API_KEY;
if(!key){console.log(JSON.stringify({ok:false,reason:'MISSING_KEY'}));process.exitCode=1;}
else try{
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',{headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(15000)});
  const data=await response.json();
  const reason=data.error?.details?.map(d=>d.reason).find(r=>['API_KEY_INVALID','API_KEY_EXPIRED','API_KEY_SERVICE_BLOCKED','SERVICE_DISABLED','BILLING_DISABLED','API_KEY_HTTP_REFERRER_BLOCKED','API_KEY_IP_ADDRESS_BLOCKED'].includes(r))||null;
  console.log(JSON.stringify({ok:response.ok,httpStatus:response.status,status:data.error?.status||null,reason,models:response.ok?(data.models||[]).filter(m=>(m.supportedGenerationMethods||[]).includes('generateContent')).map(m=>m.name):[]}));
  if(!response.ok)process.exitCode=1;
}catch{console.log(JSON.stringify({ok:false,reason:'NETWORK_OR_TIMEOUT'}));process.exitCode=2;}
