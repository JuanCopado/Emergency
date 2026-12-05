import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,it,expect} from 'vitest';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {EpisodePlanInNote,useEpisodePlan,planMedicationText} from './EpisodePlanConnection';
import {emptyFrequentContext,verifiedFrequentPlan} from './verifiedFrequentPlan';
import {makeDoc,upsertDoc} from '../clinical-note/integration/engine';
afterEach(cleanup);
const note='Paciente de 35 años, 70 kg\nAlergias: Sin alergias medicamentosas conocidas\nMedicación habitual: Ninguna';
function Probe(){
 const{draft,setDraft,reset}=useClinicalNoteDraft();
 const p=useEpisodePlan<{caseText:string;weight:string;allergy:string;reviewed:boolean}>('test',{caseText:'',weight:'',allergy:'',reviewed:false});
 const proposed=verifiedFrequentPlan('nac-no-grave',{...emptyFrequentContext,age:'35',weight:'70',option:'amoxicillin'});
 return <><button onClick={()=>setDraft(d=>({...d,workspaceText:note}))}>Nota</button>
 <button onClick={()=>{p.setContext(c=>({...c,reviewed:true}));p.setReview({snapshot:'ok',version:0});p.saveReview('Synthetic','Synthetic full treatment');}}>Review</button>
 <button onClick={()=>setDraft(d=>({...d,workspaceText:note+'\nExploración: cambió'}))}>Change</button>
 <button onClick={()=>setDraft(d=>({...d,meds:'Warfarina'}))}>Meds</button>
 <button onClick={()=>setDraft(d=>({...d,workspaceText:note.replace('Sin alergias medicamentosas conocidas','penicilina')}))}>Allergy</button>
 <button onClick={()=>setDraft(d=>({...d,workspaceText:note.replace('Ninguna','Desconocida')}))}>Unknown medication</button>
 <button onClick={()=>setDraft(d=>({...d,integration:upsertDoc(d.integration,makeDoc({id:'paste',name:'Nota',kind:'paste',text:d.workspaceText,scope:'current'}))}))}>Auto structure</button>
 <button onClick={()=>setDraft(d=>({...d,integration:upsertDoc(d.integration,makeDoc({id:'import',name:'New labs',kind:'text',text:'Prueba sintética nueva',scope:'current'}))}))}>New document</button>
 <button onClick={reset}>Reset</button><output data-testid="probe">{JSON.stringify({context:p.context,review:p.review,receipt:draft.adultPlanReview,revision:draft.adultPlanRevision,missing:p.missing,alerts:p.medicationMissing(planMedicationText(proposed))})}</output></>;
}
it('invalidates atomically even when note changes then is restored; new episode clears everything',()=>{
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);
 fireEvent.click(screen.getByText('Nota'));fireEvent.click(screen.getByText('Review'));
 expect(JSON.parse(screen.getByTestId('probe').textContent!).receipt.stale).toBe(false);
 fireEvent.click(screen.getByText('Change'));fireEvent.click(screen.getByText('Nota'));
 const state=JSON.parse(screen.getByTestId('probe').textContent!);
 expect(state.review).toBeNull();expect(state.context.reviewed).toBe(false);expect(state.receipt.stale).toBe(true);
 fireEvent.click(screen.getByText('Reset'));expect(JSON.parse(screen.getByTestId('probe').textContent!).receipt).toBeNull();
});
it('retains review on delayed structuring of unchanged note but invalidates it on a new document',()=>{
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);
 fireEvent.click(screen.getByText('Nota'));fireEvent.click(screen.getByText('Review'));fireEvent.click(screen.getByText('Auto structure'));
 expect(JSON.parse(screen.getByTestId('probe').textContent!).receipt.stale).toBe(false);
 fireEvent.click(screen.getByText('New document'));
 expect(JSON.parse(screen.getByTestId('probe').textContent!).receipt.stale).toBe(true);
});
it('uses existing medication reconciliation to block a known penicillin/amoxicillin conflict',()=>{
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);
 fireEvent.click(screen.getByText('Allergy'));
 expect(JSON.parse(screen.getByTestId('probe').textContent!).alerts.join(' ')).toMatch(/alergia.*amoxicilina/iu);
});
it('does not treat an explicitly unknown medication history as none',()=>{
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);
 fireEvent.click(screen.getByText('Unknown medication'));
 expect(JSON.parse(screen.getByTestId('probe').textContent!).missing.join(' ')).toMatch(/Aclarar medicación/);
});
it('invalidates on medication changes independently of the original note',()=>{
 render(<ClinicalNoteDraftProvider><Probe/></ClinicalNoteDraftProvider>);
 fireEvent.click(screen.getByText('Nota'));fireEvent.click(screen.getByText('Review'));fireEvent.click(screen.getByText('Meds'));
 expect(JSON.parse(screen.getByTestId('probe').textContent!).review).toBeNull();
});
it('retains condition-specific choices when navigating between plans',()=>{
 const renderApp=()=> <MemoryRouter><ClinicalNoteDraftProvider><Probe/><AdultTreatmentPlans/><EpisodePlanInNote/></ClinicalNoteDraftProvider></MemoryRouter>;
 render(renderApp());fireEvent.click(screen.getByText('Nota'));
 fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'asma-adulto'}});
 // Real form interactions, not a fabricated validation receipt.
 for(const [label,value]of [['Alcance del perfil','standard'],['Presentación de asma','moderate']] as const){
   const field=screen.queryByLabelText(label);if(field)fireEvent.change(field,{target:{value}});
 }
 // This test asserts durable slot context; the browser test completes the native form and click.
 const first=screen.getByLabelText('Alcance del perfil');expect(first).toHaveValue('standard');
 fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'bradicardia'}});
 fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:'asma-adulto'}});
 expect(screen.getByLabelText('Alcance del perfil')).toHaveValue('standard');
});
it('all 18 plans use the same episode and do not request age or weight again',()=>{
 render(<MemoryRouter><ClinicalNoteDraftProvider><Probe/><AdultTreatmentPlans/><EpisodePlanInNote/></ClinicalNoteDraftProvider></MemoryRouter>);
 fireEvent.click(screen.getByText('Nota'));
 const selector=screen.getByLabelText('Patología del adulto') as HTMLSelectElement;
 const ids=Array.from(selector.options).map(o=>o.value).filter(Boolean);expect(ids).toHaveLength(18);
 for(const id of ids){
   fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:id}});
   expect(screen.getByLabelText('Nota clínica libre · mismo episodio')).toHaveValue(note);
   expect(screen.queryByLabelText('Edad (años)')).toBeNull();expect(screen.queryByLabelText('Peso real (kg)')).toBeNull();
   expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeDisabled();
 }
});
