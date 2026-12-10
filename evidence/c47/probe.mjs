import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
const root=join(process.cwd(),'app');
const {createServer}=await import(pathToFileURL(join(root,'node_modules/vite/dist/node/index.js')));
const s=await createServer({root,configFile:false,appType:'custom',optimizeDeps:{noDiscovery:true,entries:[]},server:{middlewareMode:true}});
try {
 const {emptyState,integrate,makeDoc,upsertDoc}=await s.ssrLoadModule('/src/clinical-note/integration/engine.ts');
 const {demographicFill}=await s.ssrLoadModule('/src/clinical-note/integration/demographicFill.ts');
 const {episodePlanFacts,contextForPlan,episodeActionBlocks}=await s.ssrLoadModule('/src/treatment-plans/episodePlanFacts.ts');
 for(const narrative of ['Constantes: PA 124/76 mmHg, peso 80 kg, SpO2 92 % basal.', 'Peso 80 kg (2026-01-01). Peso 62 kg (2026-12-10).','Peso 80 lb.','Peso 80.','SpO2 92 % basal, PA 16/10 kPa.','PA 16/10 kPa.','PA 120/80 kPa.','SpO2 0.94.','PA 130/80 mmHg (2026-01-01). PA 110/70 mmHg (2026-12-10).','ClCr 40 mL/min (2026-01-01). ClCr 80 mL/min (2026-12-10).','NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).','Varón de 52 años (2026-01-01). Varón de 60 años (2026-12-10).','Peso 80 kg. Peso 82 kg.']){
 const e=episodePlanFacts({workspaceText:narrative,integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',meds:'',allergies:''});
 const {caseText,...context}=contextForPlan({caseText:''},e);console.log(JSON.stringify({narrative,context,conflicts:e.conflicts,blocks:episodeActionBlocks(e,[])}));
 }
 for(const narrative of ['Varón de 52 años y mujer de 60 años.','Paciente de 52 años o de 60 años.','Paciente de 52 años (edad no confirmada).','Madre: mujer de 63 años.','Paciente de 52 años. Corrección: paciente de 60 años.']){
 const state=upsertDoc(emptyState(),makeDoc({id:'paste',name:'Synthetic',kind:'paste',text:narrative}));const note=integrate(state,{quickPasteId:'paste'});
 console.log(JSON.stringify({narrative,fill:demographicFill(note,state,{age:'',ageUnit:'years',sex:'unknown'}),blocking:note.blocking}));
 }
}finally{await s.close();}


