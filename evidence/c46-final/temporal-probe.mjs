import {pathToFileURL} from 'node:url';import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const repo=process.cwd();const {createServer}=await import(pathToFileURL(join(repo,'app/node_modules/vite/dist/node/index.js')));const s=await createServer({root:join(repo,'app'),configFile:false,appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]},server:{middlewareMode:true}});
try {
 const {episodePlanFacts,contextForPlan,episodeActionBlocks}=await s.ssrLoadModule('/src/treatment-plans/episodePlanFacts.ts');
 const {emptyState}=await s.ssrLoadModule('/src/clinical-note/integration/engine.ts');
 const blank={integration:emptyState(),workspaceText:'',age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:''};
 for(const [field,text] of [
 ['sbp','PA 110/70 mmHg (2026-12-10). PA 130/80 mmHg (2026-01-01).'],
 ['weight','Peso 80 kg (2026-12-10). Peso 80 kg (2026-01-01).'],
 ['crcl','ClCr 40 mL/min (2026-01-01). ClCr 80 mL/min (2026-12-10).'],
 ['nihss','NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).'],
 ['age','Varón de 52 años (2026-01-01). Varón de 60 años (2026-12-10).'],
 ]) {
 const e=episodePlanFacts({...blank,workspaceText:text});const c=contextForPlan({[field]:'40',caseText:''},e);
 console.log(JSON.stringify({field,text,values:e.values,conflicts:e.conflicts,blocking:e.blocking,context:c,planBlocked:episodeActionBlocks(e,[]).some(b=>b.targets.includes('plan')||b.targets.includes('*'))}));
 }
}finally{await s.close();}
