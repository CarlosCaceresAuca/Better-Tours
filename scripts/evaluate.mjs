import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {recommend} from '../public/lib/domain.js';
import {aiRecommend,aiConfig} from '../server/recommend.mjs';
const catalog=JSON.parse(await readFile(new URL('../public/data/catalog.json',import.meta.url)));
const cases=[{hours:4,interest:'vino',language:'es',expected:'aranjuez-vip'},{hours:8,interest:'familia',language:'es',expected:'productores'},{hours:6,interest:'cultura',language:'es',expected:'cultural'},{hours:6,interest:'gastronomia',language:'en',expected:'aranjuez-vip'},{hours:8,interest:'cultivo',language:'en',expected:'aranjuez-vip'},{hours:4,interest:'cultivo',language:'es',expected:'aranjuez-vip'}];
const aiEnabled=process.argv.includes('--ai');if(aiEnabled&&!aiConfig().configured)throw new Error('Configure server AI credentials/model before --ai');
const results=[];
for(const {expected,...preferences}of cases){
  const started=performance.now();const baseline=recommend(catalog,preferences);
  const row={preferences,expected,rules:{top:baseline[0]?.id,correct:baseline[0]?.id===expected,latencyMs:performance.now()-started},ai:{status:'not_run'}};
  if(aiEnabled){try{const result=await aiRecommend(catalog,preferences);row.ai={status:'executed',...result,correct:result.routeIds[0]===expected,withinTime:result.routeIds.every(id=>catalog.routes.find(r=>r.id===id).hours<=preferences.hours)};}catch(e){row.ai={status:'error',reason:e.name==='TimeoutError'?'AI_TIMEOUT':/^AI_|^NO_ELIGIBLE/.test(e.message)?e.message:'AI_NETWORK_ERROR'};}}
  results.push(row);
  // Keep requests spaced for small free-tier quotas. No retries or paid fallback.
  if(aiEnabled)await new Promise(resolve=>setTimeout(resolve,5000));
}
const report={generatedAt:new Date().toISOString(),catalogVersion:catalog.version,model:aiEnabled?aiConfig().model:null,note:'Six synthetic preference cases, not a user study. Expected answers set before model calls using catalog tags and durations. Text still needs human review. Matching rules does not prove AI improvement.',rulesCorrect:results.filter(r=>r.rules.correct).length,total:results.length,aiExecuted:results.filter(r=>r.ai.status==='executed').length,aiCorrect:results.filter(r=>r.ai.correct).length,results};
await mkdir(new URL('../test-results/',import.meta.url),{recursive:true});
await writeFile(new URL('../test-results/evaluation'+(aiEnabled?'-ai':'')+'.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({rulesCorrect:report.rulesCorrect,total:report.total,aiExecuted:report.aiExecuted,aiCorrect:report.aiCorrect,report:'test-results/evaluation'+(aiEnabled?'-ai':'')+'.json'}));

