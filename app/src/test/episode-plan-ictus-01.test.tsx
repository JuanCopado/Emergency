import {useState} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe,expect,it} from 'vitest';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {ClinicalNoteDraftProvider,useNoteDraftField} from '../clinical-note/draft';
import {emptyState,makeDoc} from '../clinical-note/integration/engine';
import {episodePlanFacts} from '../treatment-plans/episodePlanFacts';
import {emptyFourContext,verifiedFourPlan} from '../treatment-plans/verifiedFourPlan';

const ictus01='Hemiparesia esquerda con disartria leve e desvio comisura labial e la derecha. PA 150/60 mmHg; SpO₂ 99%; glucemia 444 mg/dL; última vez bien hace 89 minutos; NIHSS 13. Peso no documentado.';
const facts=(workspaceText:string,integration=emptyState())=>episodePlanFacts({
  workspaceText,integration,age:'',ageUnit:'years',therapyWeight:'',allergies:'',meds:'',
});
const stroke=(patch:Partial<typeof emptyFourContext>)=>verifiedFourPlan('ictus-isquemico',{
  ...emptyFourContext,...patch,
});

function PlanScenario({initial}:{initial:string}){
  const [,setText]=useNoteDraftField('workspaceText');
  const [note,setNote]=useState(initial);
  return <>
    <textarea aria-label="Historia de prueba" value={note} onChange={event=>setNote(event.target.value)}/>
    <button type="button" onClick={()=>setText(note)}>Establecer historia de prueba</button>
    <AdultTreatmentPlans/>
  </>;
}
function openScenario(initial:string,condition:string){
  render(<MemoryRouter><ClinicalNoteDraftProvider><PlanScenario initial={initial}/></ClinicalNoteDraftProvider></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:'Establecer historia de prueba'}));
  fireEvent.change(screen.getByLabelText('Patología del adulto'),{target:{value:condition}});
}
const action=(id:string)=>screen.getByRole('region',{name:'Decisiones y actuaciones clínicas'}).querySelector(`[data-action="${id}"]`)!;

describe('Structured Episode → Plan',()=>{
  it('projects ICTUS-01 without filling undocumented fields',()=>{
    const result=facts(ictus01);
    expect(result.values).toEqual({});
    expect(result.calculationHolds).toEqual(expect.arrayContaining(['sbp','dbp','spo2','glucose','glucoseUnit','onsetMinutes','nihss']));
    expect(result.caseText).toBe(ictus01);
    expect(result.allergies).toBe('');
    expect(result.meds).toBe('');
    expect(result.facts.glucose?.[0]?.literal).toContain('444 mg/dL');
  });
  it('retains both conflicting weights, rejects corrected or prior input and never substitutes indexed eGFR for ClCr',()=>{
    const result=facts('Peso 65 kg.\nPeso 75 kg.\neGFR 40 mL/min/1,73 m².');
    expect(result.conflicts).toContain('weight');
    expect(result.facts.weight?.map(fact=>fact.value)).toEqual(['65','75']);
    expect(result.values.weight).toBeUndefined();
    expect(result.values.crcl).toBeUndefined();
    expect(facts('ClCr 40 mL/min.').values.crcl).toBeUndefined();
    expect(facts('ClCr 40 mL/min.').calculationHolds).toContain('crcl');
    const prior=makeDoc({id:'paste',kind:'paste',name:'Anterior',scope:'prior',text:'PA 75/40 mmHg. Peso 60 kg.'});
    expect(facts(prior.text,{...emptyState(),docs:[prior]}).values).toEqual({});
    expect(facts(prior.text,{...emptyState(),excludedPaste:prior.text}).caseText).toBe('');
  });
  it('distinguishes an explicit allergy denial and detects competing pressure readings',()=>{
    expect(facts('Sin alergias conocidas.').values.allergy).toBe('none');
    expect(facts('No consta alergia.').values.allergy).toBeUndefined();
    expect(facts('No alergia a penicilina.').values.allergy).toBeUndefined();
    const result=facts('PA 95/60 mmHg.\nPA 125/60 mmHg.');
    expect(result.conflicts).toContain('sbp');
    expect(result.values.sbp).toBeUndefined();
  });
  it('renders ICTUS-01 from the note and keeps urgent actions visible while IVT is blocked',()=>{
    openScenario(ictus01,'ictus-isquemico');
    for(const label of ['Presión sistólica (mmHg)','Presión diastólica (mmHg)','Glucemia (mg/dL)','NIHSS ya evaluado (0–42)','Minutos desde última vez bien']){
      expect(screen.queryByLabelText(label)).not.toBeInTheDocument();
    }
    expect(action('stroke-glucose')).toHaveTextContent('PENDIENTE DE DATOS');
    expect(action('stroke-ivt')).toHaveTextContent('PENDIENTE DE DATOS');
    expect(action('stroke-bp')).toHaveTextContent('PENDIENTE DE DATOS');
    expect(action('stroke-catheter')).toHaveTextContent('NO INDICADO');
    expect(action('stroke-swallow')).toHaveTextContent('INDICADO');
    expect(action('stroke-monitor')).toHaveTextContent('Unidad de ictus');
    expect(action('stroke-imaging')).toHaveTextContent('trombectomía');
    fireEvent.change(screen.getByLabelText('Estrategia de ictus'),{target:{value:'ivt'}});
    fireEvent.change(screen.getByLabelText('UN fibrinolítico y variante de producto'),{target:{value:'alteplase'}});
    const pending=screen.getByRole('list',{name:'Pendientes del plan'});
    expect(within(pending).getByText(/Falta peso para el fibrinolítico/)).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeDisabled();
    expect(document.querySelector('[data-medication="stroke-alteplase"],[data-medication="nicardipine"],[data-medication="insulin"]')).toBeNull();
  });
  it('checks product glucose and pressure boundaries independently of the chosen branch',()=>{
    const selected={branch:'ivt',option:'alteplase',imaging:'no-bleed',weight:'70',glucose:'400',onsetMinutes:'89',nihss:'13',
      sbp:'150',dbp:'60',spo2:'99',lyticClear:true,recentAnticoagulant:'no',disabling:'yes',bleeding:'no',allergy:'none',preparationVerified:true,scope:'standard'};
    expect(stroke(selected).lines.some(line=>line.id==='stroke-alteplase')).toBe(true);
    for(const patch of [{glucose:'401'},{glucose:'22,21',glucoseUnit:'mmol'},{glucose:''},{glucose:'49'},{weight:''},{imaging:'bleed'},{sbp:'185'},{preparationVerified:false}]){
      expect(stroke({...selected,...patch}).lines.some(line=>line.id==='stroke-alteplase')).toBe(false);
    }
    expect(stroke({...selected,branch:'bp',contraBP:'no'}).lines.some(line=>line.id==='nicardipine')).toBe(false);
  });
  it('reprojects sepsis when the pressure changes and requires review again when restored',()=>{
    const original='PA 75/40 mmHg. SpO2 96%.';
    openScenario(original,'sepsis-shock');
    const branch=()=>screen.getByLabelText('Situación hemodinámica');
    fireEvent.change(branch(),{target:{value:'sepsis'}});
    expect(action('sepsis-profile')).toBeNull();
    expect(action('sepsis-perfusion')).toHaveTextContent('Valorar perfusión');
    expect(screen.queryByLabelText('Presión sistólica (mmHg)')).not.toBeInTheDocument();
    for(const text of ['PA 120/70 mmHg. SpO2 96%.',original]){
      fireEvent.change(screen.getByLabelText('Historia de prueba'),{target:{value:text}});
      fireEvent.click(screen.getByRole('button',{name:'Establecer historia de prueba'}));
      expect(branch()).toHaveValue('sepsis');
      expect(action('sepsis-profile')).toBeNull();
      expect(screen.getAllByText(/no disponibles para cálculos/).length).toBeGreaterThan(0);
      expect(screen.getByRole('button',{name:'Validar plan completo'})).toBeDisabled();
    }
  });
});
