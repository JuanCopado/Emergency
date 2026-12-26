import {act,fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe,it,expect,vi} from 'vitest';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import {makeDoc,upsertDoc} from '../clinical-note/integration/engine';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {EpisodePlanInNote} from './EpisodePlanConnection';

// These jsdom integration tests exceed the default per-test timeout; the limit applies only to this file.
vi.setConfig({ testTimeout: 20000 });

const note='Paciente de 35 años. Peso actual 70 kg.\nAlergias: Sin alergias medicamentosas conocidas\nMedicación habitual: Ninguna';
function Episode(){
  const {draft,setDraft,reset}=useClinicalNoteDraft();
  return <>
    <button type="button" onClick={()=>setDraft(d=>({...d,workspaceText:note}))}>Cargar historia</button>
    <button type="button" onClick={()=>setDraft(d=>({...d,workspaceText:note+'\nSíntoma nuevo.'}))}>Editar historia</button>
    <button type="button" onClick={()=>setDraft(d=>({...d,integration:upsertDoc(d.integration,makeDoc({
      id:'paste',kind:'paste',name:'Texto',scope:'current',text:d.workspaceText,
    }))}))}>Estructurar texto sin cambios</button>
    <button type="button" onClick={()=>setDraft(d=>({...d,integration:{...d.integration,confirmedDocIds:['paste']}}))}>Cambiar fuente verificada</button>
    <button type="button" onClick={()=>setDraft(d=>({...d,meds:'Tratamiento sintético actualizado'}))}>Editar medicación</button>
    <button type="button" onClick={reset}>Nuevo episodio sintético</button>
    <pre data-testid="receiver">{JSON.stringify({receipt:draft.adultPlanReview,plan:draft.plan,final:draft.workspaceFinal,discharge:draft.discharge,original:draft.workspaceText})}</pre>
    <AdultTreatmentPlans/>
    <EpisodePlanInNote/>
  </>;
}
function setup(){
  render(<MemoryRouter><ClinicalNoteDraftProvider><Episode/></ClinicalNoteDraftProvider></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:'Cargar historia'}));
  // The age of the text is offered; the plan takes it once the clinician confirms it.
  fireEvent.click(screen.getByRole('button',{name:/^Es la edad del paciente: 35/}));
}
const read=()=>JSON.parse(screen.getByTestId('receiver').textContent!);
const select=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label,{exact:true}),{target:{value}});
function reviewLumbalgia(){
  select('Patología del adulto','lumbalgia-aguda');
  select('Alcance del perfil','standard');
  select('Banderas rojas del perfil','no');
  select('Contraindicación o riesgo GI/renal/CV que invalida este AINE simple','no');
  const component=within(screen.getByTestId('complete-frequent-plan'));
  const allergy=component.queryByLabelText('Alergia a medicamentos/productos de ESTE plan');
  if(allergy)fireEvent.change(allergy,{target:{value:'none'}});
  for(const check of component.getAllByRole('checkbox'))fireEvent.click(check);
  const close=component.getByRole('button',{name:'Validar plan completo'});
  expect(close).toBeDisabled();
  const buttons=[...screen.getByTestId('complete-frequent-plan').querySelectorAll<HTMLButtonElement>('[data-review-action]')];
  expect(buttons.length).toBeGreaterThan(4);
  expect(buttons.every(button=>!button.disabled)).toBe(true);
  for(const button of buttons.slice(0,-1))fireEvent.click(button);
  expect(close).toBeDisabled();
  fireEvent.click(buttons.at(-1)!);
  expect(close).toBeEnabled();
  fireEvent.click(close);
  expect(read().receipt.reviewedActionIds).toHaveLength(buttons.length);
}

describe('reviewed adult episode → note and professional report',()=>{
  it('transfers the same reviewed actions, medication and source to all three documents and withdraws them atomically after edit/restoration',()=>{
    setup();
    reviewLumbalgia();
    const valid=read();
    expect(valid.receipt.stale).toBe(false);
    expect(valid.receipt.medicationSafetyReviewed).toBe(true);
    expect(valid.receipt.evidenceRefs?.length).toBeGreaterThan(0);
    expect(valid.receipt.evidenceRefs?.every((ref:{catalog:string})=>ref.catalog==='frequent')).toBe(true);
    expect(valid.original).toBe(note);
    for(const text of [valid.plan,valid.final,valid.discharge.report]){
      expect(text).toContain('Ibuprofeno');
      expect(text).toContain('400 mg');
      // F2: the source travels as a canonical identifier (resolved and rendered by the server), not as «title · URL».
      expect(text).toMatch(/Fuente canónica: frequent\/\w+/u);
      expect(text).not.toContain('https://');
      expect(text.match(/Fin de la propuesta terapéutica revisada\./g)).toHaveLength(1);
    }
    expect(valid.discharge.treatment).toBe('');
    fireEvent.click(screen.getByRole('button',{name:'Estructurar texto sin cambios'}));
    expect(read().receipt.stale).toBe(false);
    fireEvent.click(screen.getByRole('button',{name:'Editar historia'}));
    fireEvent.click(screen.getByRole('button',{name:'Cargar historia'}));
    const stale=read();
    expect(stale.receipt.stale).toBe(true);
    expect(stale.original).toBe(note);
    for(const text of [stale.plan,stale.final,stale.discharge.report])expect(text).not.toContain('Ibuprofeno');
    fireEvent.click(screen.getByRole('button',{name:'Nuevo episodio sintético'}));
    expect(read().receipt).toBeNull();
  });

  it('invalidates a reviewed episode if source assignment or clinically material medication changes',()=>{
    setup();
    reviewLumbalgia();
    fireEvent.click(screen.getByRole('button',{name:'Cambiar fuente verificada'}));
    expect(read().receipt.stale).toBe(true);
    expect(read().final).not.toContain('Fin de la propuesta');
    const field=screen.getByLabelText('Alcance del perfil');
    act(()=>fireEvent.change(field,{target:{value:'standard'}}));
    expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeDisabled();
  });

  it('reads the same age and weight for all eighteen plans and withholds complete review of incomplete actions',()=>{
    setup();
    fireEvent.click(screen.getByRole('button',{name:/^Es el peso actual del paciente: 70 kg/}));
    const picker=screen.getByLabelText('Patología del adulto') as HTMLSelectElement;
    const ids=Array.from(picker.options).map(option=>option.value).filter(Boolean);
    expect(ids).toHaveLength(18);
    for(const id of ids){
      select('Patología del adulto',id);
      expect(screen.queryByLabelText('Edad (años)')).toBeNull();
      expect(screen.queryByLabelText('Peso real (kg)')).toBeNull();
      expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeDisabled();
    }
  });
});
