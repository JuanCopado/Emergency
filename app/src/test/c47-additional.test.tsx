import {cleanup,fireEvent,screen} from '@testing-library/react';
import {afterEach,expect,it} from 'vitest';
import ClinicalNote from '../pages/ClinicalNote';
import {renderAt} from './render';
import {makeDoc,upsertDoc,integrate,emptyState} from '../clinical-note/integration/engine';
import {episodePlanFacts,contextForPlan} from '../treatment-plans/episodePlanFacts';
import {confirmEpisode} from './writtenWeight';
afterEach(cleanup);
it.each(['PA 16/10 kPa.','SpO2 92 % basal, PA 16/10 kPa.'])('retains an incompatible BP unit outside numeric plan inputs: %s',workspaceText=>{
 const e=episodePlanFacts({workspaceText,integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',meds:'',allergies:''});
 const c=contextForPlan({sbp:'120',dbp:'80',nitrateHemodynamics:'prior',caseText:''},e);
 expect(e.conflicts).toEqual(expect.arrayContaining(['sbp','dbp']));
 expect(c.nitrateHemodynamics).toBe('');
 expect([c.sbp,c.dbp]).toEqual(['','']);
});
it.each(['Paciente de 52 años o de 60 años.','Paciente de 52 años (edad no confirmada).','Varón de 52 años y mujer de 60 años.'])('preserves empty fields when applying an ambiguous source: %s',async text=>{
 await renderAt('/clinical-note',[{path:'/clinical-note',element:<ClinicalNote/>}],'es');
 fireEvent.change(screen.getByTestId('free-text-original'),{target:{value:text}});
 await screen.findByTestId('integration-note',{}, {timeout:3000});
 fireEvent.click(screen.getByTestId('integration-apply'));
 expect([document.querySelector<HTMLInputElement>('input[aria-label="Edad"]')?.value,document.querySelector<HTMLSelectElement>('select[aria-label="Sexo"]')?.value]).toEqual(['','unknown']);
});

it.each([
 ['crcl','ClCr 40 mL/min (2026-01-01). ClCr 80 mL/min (2026-12-10).','80'],
 ['nihss','NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).','10'],
 ['age','Varón de 52 años (2026-01-01). Varón de 60 años (2026-12-10).','60'],
] as const)('honours an explicitly selected episode date for %s',(key,workspaceText,value)=>{
 const source={workspaceText,integration:{...emptyState(),episodeDate:'2026-12-10'},age:'',ageUnit:'years' as const,therapyWeight:'',meds:'',allergies:''};
 // The age is offered and waits for the clinician; the rest is read directly.
 const e=key==='age'?confirmEpisode(source,['age']):episodePlanFacts(source);
 expect(e.values[key]).toBe(value);
});
it.each(['Paciente de 52 años (edad no confirmada).','Paciente de 52 años o de 60 años.'])('doubt also clears any cached plan age: %s',workspaceText=>{
 const e=episodePlanFacts({workspaceText,integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',meds:'',allergies:''});
 expect(contextForPlan({age:'52',caseText:''},e).age).toBe('');
});

it('keeps the written pressure and unit available for review',()=>{
 const state=upsertDoc(emptyState(),makeDoc({id:'paste',name:'Audit',kind:'paste',text:'PA 16/10 kPa.'}));
 const item=integrate(state,{quickPasteId:'paste'}).items.find(i=>i.facts.some(f=>f.key==='bp'));
 expect(item?.raw).toContain('16/10 kPa');
 expect(item?.facts.find(f=>f.key==='bp')).toMatchObject({value:'16/10',unit:'kpa',unitImplied:null});
});

it('cannot choose an observation when a single fragment carries two unresolved dates',()=>{
 const e=episodePlanFacts({workspaceText:'NIHSS 5 (2026-01-01) / NIHSS 5 (2026-12-10).',integration:emptyState(),age:'',ageUnit:'years',therapyWeight:'',meds:'',allergies:''});
 expect(e.conflicts).toContain('nihss');
 expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
});
