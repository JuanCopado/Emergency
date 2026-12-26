import {LANGUAGES} from '../i18n';
import {documentLanguage} from '../clinical-note/documentLanguage';
import labels from '../../../clinical/qa/document-labels.json';
import {afterEach,it,expect} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import {episodePlanDocumentsCurrent,restoreLinkedDocumentBase} from './episodePlanDocuments';
import FreeTextWorkspace from '../clinical-note/FreeTextWorkspace';
afterEach(cleanup);
const raw='Paciente de 35 años, 70 kg\nAlergias: Sin alergias conocidas\nMedicación habitual: Ninguna';
const treatment='PLAN SINTÉTICO\nDosis: DOSE_SYNTHETIC_A\nFuentes: https://example.invalid/verified-source';
function Probe({editor=false}:{editor?:boolean}){
 const{draft,setDraft,reset}=useClinicalNoteDraft();
 return <>
 <button onClick={()=>setDraft(s=>({...s,workspaceText:raw,plan:'Plan previo',workspaceFinal:'Nota final previa',discharge:{...s.discharge,report:'Informe previo',treatment:'Tratamiento domiciliario previo',instructions:'Instrucciones previas'}}))}>Existing</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceText:raw}))}>Raw only</button>
 <button onClick={()=>setDraft(s=>({...s,adultPlanReview:{condition:'synthetic',title:'SYNTHETIC',text:treatment,
   revision:s.adultPlanRevision,stale:false,reviewedActionIds:['treatment:synthetic'],medicationSafetyReviewed:true}}))}>Validate</button>
 <button onClick={()=>setDraft(s=>({...s,therapyWeight:'80'}))}>Weight</button>
 <button onClick={()=>setDraft(s=>({...s,therapyWeight:''}))}>Restore weight</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceText:raw+'\nExploración: dato nuevo.'}))}>New case</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceFinal:'Prefijo del médico\n'+s.workspaceFinal+'\nSufijo del médico'}))}>Outside edit</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceFinal:s.workspaceFinal.replace('DOSE_SYNTHETIC_A','DOSE_SYNTHETIC_EDITED')}))}>Inside edit</button>
 <button onClick={()=>setDraft(s=>({...s,discharge:{...s.discharge,report:'Prefijo de alta\n'+s.discharge.report}}))}>Report edit</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceFinal:s.workspaceFinal.replace('Tratamiento del episodio · propuesta revisada en evaluación local','Delimitador editado')}))}>Broken boundary</button>
 <button onClick={()=>setDraft(s=>restoreLinkedDocumentBase(s,'final'))}>Recover</button>
 {(['plan','final','report'] as const).map(key=><button key={key} onClick={()=>setDraft(s=>{
   const part=s.adultPlanDocuments!.parts[key];
   const copy=part.segment.trimStart().replace('DOSE_SYNTHETIC_A','UNREVIEWED_COPY');
   if(key==='plan')return {...s,plan:s.plan+'\n'+copy};
   if(key==='final')return {...s,workspaceFinal:s.workspaceFinal+'\n'+copy};
   return {...s,discharge:{...s.discharge,report:s.discharge.report+'\n'+copy}};
 })}>Paste {key}</button>)}
 <button onClick={()=>setDraft(s=>({...s,workspaceText:raw+'\nFin de la propuesta terapéutica revisada.'}))}>Unlinked</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceFinal:s.workspaceFinal+labels.ar.end}))}>Mixed paste</button>
 <button onClick={()=>setDraft(s=>({...s,workspaceFinal:s.workspaceFinal.slice(0,s.workspaceFinal.lastIndexOf('\n'))}))}>Missing end</button>
 <select aria-label="Language" onChange={e=>{const language=documentLanguage(e.target.value);setDraft(s=>({...s,language}));}}>
  {LANGUAGES.map(({code})=><option key={code}>{code}</option>)}
 </select>
 <button onClick={reset}>Reset</button>
 <output data-testid="state">{JSON.stringify({draft,current:episodePlanDocumentsCurrent(draft)})}</output>
 {editor&&<FreeTextWorkspace sharedSource current={{chief:draft.chief,hpi:draft.hpi,pmh:draft.pmh,allergies:draft.allergies,meds:draft.meds,exam:draft.exam,problems:draft.problems,plan:draft.plan}} onApply={()=>{}} onGoExport={()=>{}} hasIdentifier={()=>false}/>}
 </>;
}
const state=()=>JSON.parse(screen.getByTestId('state').textContent!);
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
function setup(seed='Existing'){render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);click(seed);click('Validate');}
it('one validation incorporates exact dose/source into final note, canonical plan and professional report without replacing previous text',()=>{
 setup();const {draft,current}=state();expect(current).toBe(true);
 expect(draft.workspaceText).toBe(raw);
 for(const text of [draft.plan,draft.workspaceFinal,draft.discharge.report])expect(text).toContain(treatment);
 expect(draft.plan.startsWith('Plan previo')).toBe(true);expect(draft.workspaceFinal.startsWith('Nota final previa')).toBe(true);expect(draft.discharge.report.startsWith('Informe previo')).toBe(true);
 expect(draft.discharge.treatment).toBe('Tratamiento domiciliario previo');expect(draft.discharge.instructions).toBe('Instrucciones previas');
 expect(draft.discharge.report).toContain('no acredita administración ni pauta domiciliaria');
 expect(draft.therapeuticReview).toBeNull();expect(draft.clinicianReviewed).toBe(false);
});
it('never nests a fresh review inside an unlinked pasted block',()=>{
 setup('Unlinked');
 const {draft,current}=state();
 expect(current).toBe(false);
 expect(draft.adultPlanReview.stale).toBe(true);
 expect(draft.workspaceText).toContain('Fin de la propuesta');
 expect(draft.plan).toBe('');
 expect(draft.discharge.report).toBe('');
 click('Raw only');click('Validate');expect(state().current).toBe(true);
});
it.each(['plan','final','report'])('refuses to revalidate an edited second copy in %s',key=>{
 setup();
 click('Paste '+key);
 expect(state().current).toBe(false);
 click('Validate');
 const {draft,current}=state();
 const text=key==='plan'?draft.plan:key==='final'?draft.workspaceFinal:draft.discharge.report;
 expect(text).toContain('UNREVIEWED_COPY');
 expect(current).toBe(false);
 expect(draft.adultPlanDocuments.conflicts).toContain(key);
});
it('keeps a pasted withdrawn block out of a new review and preserves it during explicit recovery',()=>{
 setup();click('Weight');click('Paste final');click('Validate');
 expect(state().current).toBe(false);
 expect(state().draft.adultPlanDocuments.conflicts).toEqual(['final']);
 click('Recover');
 expect(state().draft.workspaceFinal).toBe('Nota final previa');
 expect(state().draft.adultPlanDocuments.withdrawn.at(-1).text).toContain('UNREVIEWED_COPY');
 click('Validate');expect(state().current).toBe(true);
 expect(state().draft.workspaceFinal).not.toContain('UNREVIEWED_COPY');
});
it('revalidates without duplicating a dose or a source URL',()=>{
 setup();click('Validate');click('Validate');
 const{draft,current}=state();expect(current).toBe(true);
 for(const text of [draft.plan,draft.workspaceFinal,draft.discharge.report]){
  expect(text.split('DOSE_SYNTHETIC_A')).toHaveLength(2);expect(text.split('https://example.invalid/verified-source')).toHaveLength(2);
 }
});
it('withdraws all linked copies after a case edit, never revives on restoring old data, then permits a fresh validation',()=>{
 setup();click('Weight');const s=state();expect(s.current).toBe(false);expect(s.draft.adultPlanReview.stale).toBe(true);
 expect(s.draft.plan).toBe('Plan previo');expect(s.draft.workspaceFinal).toBe('Nota final previa');expect(s.draft.discharge.report).toBe('Informe previo');
 click('Restore weight');expect(state().current).toBe(false);click('Validate');expect(state().current).toBe(true);
});
it('retains physician edits outside the linked region during withdrawal and revalidation',()=>{
 setup();click('Outside edit');expect(state().draft.workspaceFinal).toBe('Prefijo del médico\nNota final previa\nSufijo del médico');
 click('Validate');expect(state().draft.workspaceFinal).toContain('Prefijo del médico\nNota final previa\nSufijo del médico');expect(state().current).toBe(true);
});
it('retains an edited treatment draft in history without treating the changed dose as validated',()=>{
 setup();click('Inside edit');const{draft,current}=state();expect(current).toBe(false);
 expect(draft.workspaceFinal).not.toContain('DOSE_SYNTHETIC_EDITED');expect(draft.adultPlanDocuments.withdrawn.at(-1).text).toContain('DOSE_SYNTHETIC_EDITED');
 click('Validate');expect(state().draft.workspaceFinal).toContain('DOSE_SYNTHETIC_A');expect(state().current).toBe(true);
});
it('editing the report requires a new review and preserves its other paragraphs',()=>{
 setup();click('Report edit');expect(state().current).toBe(false);expect(state().draft.discharge.report).toBe('Prefijo de alta\nInforme previo');
 click('Validate');expect(state().current).toBe(true);expect(state().draft.discharge.report.startsWith('Prefijo de alta\nInforme previo')).toBe(true);
});
it('fails closed on a damaged boundary, preserves text, and can explicitly recover the prior copy with history',()=>{
 setup();click('Broken boundary');expect(state().current).toBe(false);expect(state().draft.adultPlanDocuments.conflicts).toContain('final');
 expect(state().draft.workspaceFinal).toContain('Delimitador editado');click('Validate');expect(state().current).toBe(false);
 click('Recover');expect(state().draft.workspaceFinal).toBe('Nota final previa');expect(state().draft.adultPlanDocuments.withdrawn.at(-1).text).toContain('Delimitador editado');
 click('Validate');expect(state().current).toBe(true);
});
it('seeds empty documents from the unchanged original and refreshes only those automatic seeds when the source changes',()=>{
 setup('Raw only');expect(state().draft.workspaceFinal.startsWith(raw)).toBe(true);expect(state().draft.discharge.report.startsWith(raw)).toBe(true);
 click('New case');click('Validate');expect(state().draft.workspaceFinal).toContain('Exploración: dato nuevo.');expect(state().draft.discharge.report).toContain('Exploración: dato nuevo.');expect(state().current).toBe(true);
});
it('new episode removes previous documents, sources and contribution history',()=>{
 setup();click('Inside edit');click('Reset');const{draft,current}=state();expect(current).toBe(false);
 expect(draft.adultPlanReview).toBeNull();expect(draft.adultPlanDocuments).toBeNull();expect(draft.workspaceFinal).toBe('');expect(draft.discharge.report).toBe('');
});
it('blocks final copy/download on a changed patient even when the original text did not change, and restores them after review',()=>{
 render(<ClinicalNoteDraftProvider><Probe editor/></ClinicalNoteDraftProvider>);click('Raw only');click('Validate');
 expect(screen.getByTestId('free-text-copy')).toBeEnabled();expect(screen.getByTestId('free-text-download')).toBeEnabled();
 click('Weight');expect(screen.getByTestId('free-text-copy')).toBeDisabled();expect(screen.getByTestId('free-text-download')).toBeDisabled();
 click('Restore weight');expect(screen.getByTestId('free-text-copy')).toBeDisabled();click('Validate');expect(screen.getByTestId('free-text-copy')).toBeEnabled();
});

it.each(LANGUAGES)('matches the document label review and warning to the registry in $code',({code,review})=>{
 const copy=labels[code as keyof typeof labels];
 expect(copy.review).toBe(review);
 expect('draft' in copy).toBe(review==='machine_draft_unreviewed');
 expect(copy.warning.trim()).not.toBe('');
});

it.each(LANGUAGES)('keeps the reviewed block unique and recoverable in $code',({code})=>{
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);
 fireEvent.change(screen.getByLabelText('Language'),{target:{value:code}});
 click('Existing');click('Validate');click('Validate');
 const copy=labels[code as keyof typeof labels];
 expect(state().current).toBe(true);
 for(const text of [state().draft.workspaceFinal,state().draft.plan,state().draft.discharge.report]){
   expect(text.split(copy.begin)).toHaveLength(2);
   expect(text.split(copy.end)).toHaveLength(2);
 }
 click('Missing end');click('Validate');
 expect(state().current).toBe(false);
 expect(state().draft.adultPlanDocuments.conflicts).toContain('final');
 click('Recover');click('Validate');
 expect(state().current).toBe(true);
 click('Mixed paste');click('Validate');
 expect(state().current).toBe(false);
 expect(state().draft.adultPlanDocuments.conflicts).toContain('final');
});
