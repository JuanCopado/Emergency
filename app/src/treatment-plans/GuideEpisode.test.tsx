import {documentLanguage} from '../clinical-note/documentLanguage';
import {regimens} from './guideRegimens';
import {languageNotice} from './partialLanguage';
import {guideLabels} from './guideLabels';
import {act,render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {describe,it,expect,afterEach,beforeEach,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {guideKeys,type GuideKey} from '../clinical-guides/guidePlanKeys';
import {DOSE_FIGURE} from './shockDoseFigure';
import {guideAlternatives,guideBranches,otherAlternatives,pendingScope,reviewReasons} from './guideCase';
import {guideChoices} from './guideInterventions';
import titles from '../clinical-guides/titles.json';
import i18n,{LANGUAGES,textDirection} from '../i18n';
import extensionCopy from '../../../clinical/qa/evidence-extension-notice.json';
import rawNote from '../test/fixtures/candidate-export-note.json';
import type {ClinicalNotePayload} from '../clinical-note/types';
import type {Draft} from '../clinical-note/draft';
import {candidateExportProjection} from './candidatePlanExport';
import {episodePlanDocumentsCurrent} from './episodePlanDocuments';

import {EpisodePlanExportNotice,EpisodePlanInNote} from './EpisodePlanConnection';
import paths from '../clinical-guides/decisionPaths.json';
import guidePaths from './guideReferencePaths';
import {guideDeadline,guideExtensionNotice} from './guideValidity';
// The result must not depend on the day the tests run: no recorded extension and a fixed clock, one hour before the
// first guide window ends. Expiry and extensions have their own tests, with their own dates.
const evidence=vi.hoisted(()=>({extensions:{} as Record<string,unknown>}));
vi.mock('../../../clinical/references/evidence-review-extensions.json?raw',()=>({get default(){return JSON.stringify(evidence);}}));
const everyGuideCurrent=Math.min(...guideKeys.map(key=>Date.parse(guidePaths[key].checked+'T00:00:00Z')+guidePaths[key].days*86400000))-3600000;
beforeEach(()=>{evidence.extensions={};vi.useFakeTimers({now:everyGuideCurrent,toFake:['Date']});});
afterEach(()=>{vi.useRealTimers();});
// These jsdom integration tests exceed the default per-test timeout; the limit applies only to this file.
vi.setConfig({ testTimeout: 20000 });
let current:Draft;

function Episode(){
  const {draft,setDraft}=useClinicalNoteDraft();
  current=draft;
  return <>
    <button onClick={()=>setDraft(d=>({...d,workspaceText:'Caso ficticio de evaluación.',age:'48',ageUnit:'years'}))}>Cargar simulación</button>
    <button onClick={()=>setDraft(d=>({...d,plan:'Fin de la propuesta terapéutica revisada.'}))}>Pegar cierre previo</button>
    <button onClick={()=>setDraft(d=>({...d,age:'16'}))}>Modificar edad</button>
    {['48 85','80 85','70 85','70 15','70 50','70 7'].map(pair=><button key={pair} onClick={()=>
      setDraft(d=>({...d,therapyWeight:pair.split(' ')[0]!,workspaceText:'Caso simulado. ClCr '+pair.split(' ')[1]+' mL/min.'}))}>Datos renales {pair}</button>)}
    <button onClick={()=>setDraft(d=>({...d,allergies:'Sin alergias conocidas'}))}>Alergias descartadas</button>
    <button onClick={()=>setDraft(d=>({...d,allergies:'Anafilaxia a vancomicina'}))}>Alergia a vancomicina</button>
    <button onClick={()=>setDraft(d=>({...d,allergies:'P.N.CR. (anafilaxia)'}))}>Antecedente ambiguo</button>
    <button onClick={()=>setDraft(d=>({...d,allergies:'Trandate'}))}>Alergia a Trandate</button>
    <output data-testid="note">{draft.workspaceFinal}</output>
    <output data-testid="report">{draft.discharge.report}</output>
    <output data-testid="plan">{draft.plan}</output>
    <output data-testid="refs">{JSON.stringify(draft.adultPlanReview?.evidenceRefs)}</output>
    <button onClick={()=>setDraft(d=>({...d,workspaceText:'Potasio actual 6,8 mmol/L.'}))}>Cargar valor concordante</button>
    <button onClick={()=>setDraft(d=>({...d,workspaceText:'Potasio actual 2,4 mmol/L.'}))}>Cargar discrepancia</button>
    <EpisodePlanInNote/>
    {draft.adultPlanReview&&<div data-testid="export-notice"><EpisodePlanExportNotice pending={!episodePlanDocumentsCurrent(draft)} ready={episodePlanDocumentsCurrent(draft)}/></div>}
    <AdultTreatmentPlans/>
  </>;
}
function mount(key?:GuideKey){
  render(<MemoryRouter initialEntries={['/treatment-plans'+(key?'?guide='+key:'')]}>
    <ClinicalNoteDraftProvider><Episode/></ClinicalNoteDraftProvider>
  </MemoryRouter>);
  fireEvent.click(screen.getByText('Cargar simulación'));
}
async function enter(){
  fireEvent.click(await screen.findByText('Preparar propuesta para este episodio',{}, {timeout:8000}));
  return within(await screen.findByTestId('guide-case-form'));
}
function pleuralDevice(branch:string){return branch==='catheter'?'Catéter de descompresión':'Equipo de toracostomía abierta y tubo de drenaje';}
it.each([
  ['bacterial-lp','producto'],['bacterial-defer','peso'],['bacterial-defer','ClCr'],['bacterial-lp','intención'],['bacterial-defer','alergias'],
] as const)('SNC-B · %s verifica transferencia e invalida al modificar %s',async(branch,edit)=>{
  mount('cns-infection');
  fireEvent.click(screen.getByText('Alergias descartadas'));
  fireEvent.click(screen.getByText('Datos renales 70 85'));
  const ui=await enter();
  const change=(label:string|RegExp,value:string)=>fireEvent.change(ui.getByLabelText(label),{target:{value}});
  change('Rama clínica',branch);
  change(/Producto, fase o técnica/,'normon-meningitis');
  const profile=regimens(branch).find(p=>p.id==='normon-meningitis')!;
  fireEvent.click(ui.getByLabelText(profile.check));
  fireEvent.click(ui.getByLabelText(/He confirmado alta resistencia/));
  change('Alergia grave a vancomicina','no');
  fireEvent.click(ui.getByLabelText('Proponer primera dosis en simulación'));
  expect(ui.getByLabelText('Producto de vancomicina')).toHaveValue('');
  change('Producto de vancomicina','85651');
  change('Modalidad de primera dosis','ordinary');
  change('Dosis elegida de vancomicina (mg/kg)','20');
  change('Diluyente de vancomicina','saline');
  fireEvent.click(ui.getByLabelText(/Embarazo descartado/));
  fireEvent.click(ui.getByLabelText(/Función renal conciliada/));
  fireEvent.click(ui.getByLabelText(/He revisado preparación, vigilancia y lavado/));
  for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))
    fireEvent.change(el,{target:{value:'yes'}});
  fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
  for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
  const close=ui.getByText('Vincular actuaciones revisadas');
  expect(close).toBeEnabled();
  fireEvent.click(close);
  expect(episodePlanDocumentsCurrent(current)).toBe(true);
  expect(current.adultPlanReview?.evidenceRefs?.map(ref=>ref.id)).toContain('link-3c45c2a89b4c0e');
  expect(current.discharge.report).toContain('1500 mg');

  const note=structuredClone(rawNote) as ClinicalNotePayload;
  note.encounter.encounter_id=current.encounter;
  note.language='es-ES';
  note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
  note.evidence_refs=current.adultPlanReview!.evidenceRefs;
  Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true});
  Object.assign(note.clinician_validation,{reviewed:true});
  expect(candidateExportProjection(note,current,{}).sections.medications).toContain('1500 mg');
  if(edit==='intención'){
    change('Dosis elegida de vancomicina (mg/kg)','15');
    change('Dosis elegida de vancomicina (mg/kg)','20');
    expect(ui.getByLabelText(/He revisado preparación, vigilancia y lavado/)).not.toBeChecked();
  }else if(edit==='alergias'){
    change('Alergia grave a vancomicina','yes');
    expect(ui.getByLabelText('Proponer primera dosis en simulación')).toBeDisabled();
    expect(ui.queryByLabelText('Producto de vancomicina')).toBeNull();
  }else if(edit==='producto'){
    change('Producto de vancomicina','67282');
    change('Producto de vancomicina','85651');
  }else{
    fireEvent.click(screen.getByText(edit==='peso'?'Datos renales 80 85':'Datos renales 70 50'));
    fireEvent.click(screen.getByText('Datos renales 70 85'));
  }
  expect(episodePlanDocumentsCurrent(current)).toBe(false);
  expect(candidateExportProjection.bind(null,note,current,{})).toThrow(/nueva revisión/);
});
beforeEach(async()=>{await i18n.changeLanguage('es');});
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it.each([
  ['potassium-emergencies','hyper-ecg','hypo-oral','gluconate'],
  ['hypertensive-emergencies','organ-injury','no-injury','aorta'],
  ['cns-infection','bacterial-lp','bacterial-defer','steroid'],
  ['upper-gi-bleeding','variceal','peptic','terlipressin'],
  ['cardiac-tamponade-pericardial-emergency','percutaneous','surgical','volume'],
] as const)('%s · a contraindication survives a round trip without restoring confirmations',async (key,branch,other,id)=>{
  mount(key);
  const ui=await enter();
  const choose=(value:string)=>fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value}});
  choose(branch);
  const choice=guideChoices(branch).find(c=>c.id===id)!;
  const radio=()=>document.querySelector<HTMLInputElement>(`[name="guide-option"][value="${id}"]`)!;
  fireEvent.click(ui.getByText(/Otras alternativas valoradas/));
  const reason=()=>within(ui.getByRole('group',{name:'No seleccionada · '+choice.label}));
  expect(ui.getByText(/Las contraindicaciones presentes se conservan/)).toHaveTextContent('hasta retirar explícitamente el motivo');
  fireEvent.click(reason().getByLabelText('Contraindicación presente'));
  expect(radio()).toBeDisabled();
  // Changing another radio must not silently remove a documented contraindication.
  expect(reason().getByLabelText('Recurso no disponible')).toBeDisabled();
  if(key==='potassium-emergencies'){
    fireEvent.change(ui.getByLabelText('Potasio medido'),{target:{value:'6,8'}});
    expect(radio()).toBeDisabled();
    fireEvent.click(ui.getByText('Borrar transcripción y reiniciar revisión'));
    expect(radio()).toBeDisabled();
  }
  choose(other);
  if(guideChoices(other).some(c=>c.id===id))expect(radio()).toBeDisabled();
  else expect(ui.getByText(/Otras alternativas valoradas/)).toHaveTextContent('0 documentadas');
  choose(branch);
  expect(radio()).toBeDisabled();
  expect(radio()).not.toBeChecked();
  expect(ui.getByLabelText(/He revisado el alcance de adulto/)).not.toBeChecked();
  fireEvent.click(reason().getByText('Retirar motivo'));
  expect(radio()).toBeEnabled();
  expect(radio()).not.toBeChecked();
  expect(current.adultPlanReview).toBeFalsy();
});

async function prepareCase(id:GuideKey,branch:string,conflict=false,option?:string){
  mount(id);
  if(conflict)fireEvent.click(screen.getByText('Cargar discrepancia'));
  const ui=await enter();
  fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:branch}});
  if(conflict){
    fireEvent.change(ui.getByLabelText('Potasio medido'),{target:{value:'6,8'}});
    fireEvent.click(ui.getByLabelText('mmol/L'));
    fireEvent.click(ui.getByLabelText('Informe de laboratorio'));
    fireEvent.change(ui.getByLabelText('Fecha de muestra'),{target:{value:'2026-12-13'}});
    fireEvent.change(ui.getByLabelText('Hora de muestra'),{target:{value:'15:10'}});
  }
  if(option){
    const choice=guideChoices(branch).find(c=>c.id===option)!;
    fireEvent.click(ui.getByLabelText(choice.label));
    fireEvent.click(ui.getByLabelText(choice.confirm));
  }
  for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
  fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
  for(const el of ui.queryAllByText('Revisar actuación'))fireEvent.click(el);
  return ui.getByText('Vincular actuaciones revisadas');
}
function reviewedNote(code:string){
  const note=structuredClone(rawNote) as ClinicalNotePayload;
  note.encounter.encounter_id=current.encounter;
  note.language=documentLanguage(code);
  note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
  note.evidence_refs=current.adultPlanReview!.evidenceRefs;
  Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
    source_metadata_checked:true,burned_in_identifiers_checked:true});
  Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
  return note;
}
it('T1 · el bloque de historia distingue propuesta parcial y realización',async()=>{
  fireEvent.click(await prepareCase('tension-pneumothorax','catheter'));
  const status=screen.getByTestId('episode-plan-documents-status');
  expect(status).toHaveTextContent(/parcial/i);
  expect(status.parentElement).not.toHaveTextContent(/plan completo|con dosis/i);
  await i18n.changeLanguage('pt');
  expect(status.parentElement).toHaveTextContent(/parcial/i);
  expect(status.parentElement).not.toHaveTextContent(/plano completo|com doses/i);
});
it('T1 · exportación mantiene el alcance parcial antes y después de editar',async()=>{
  fireEvent.click(await prepareCase('tension-pneumothorax','catheter'));
  const notice=screen.getByTestId('export-notice');
  expect(within(notice).getByRole('note')).toHaveTextContent(/propuesta parcial y sus fuentes/i);
  fireEvent.click(screen.getByText('Modificar edad'));
  expect(within(notice).getByRole('alert')).toHaveTextContent(/propuesta parcial/i);
  expect(notice).not.toHaveTextContent(/plan completo/i);
});
it.each(LANGUAGES)('HDA · $code · idioma del documento e invalidación tras edición',async({code})=>{
  const close=await prepareCase('upper-gi-bleeding','peptic');
  fireEvent.click(close);
  const original=current.workspaceFinal;
  await act(async()=>{await i18n.changeLanguage(code);});
  expect(i18n.resolvedLanguage).toBe(code);
  expect(episodePlanDocumentsCurrent(current)).toBe(true);
  expect(current.workspaceFinal).toBe(original);
  const notice=screen.getByTestId('export-notice');
  expect(within(notice).getByRole('note')).toBeVisible();
  const checkLanguage=()=>{
    const warning=notice.querySelector('[data-translation-status="pending"]');
    if(code==='es')expect(warning).toBeNull();
    else {
      expect(warning).toHaveAttribute('lang',code);
      expect(warning).toBeVisible();
    }
  };
  checkLanguage();
  const note=reviewedNote(code);
  const output=candidateExportProjection(note,current,{});
  if(code!=='es'){
    const {initial_actions,monitoring,reassessment,disposition}=output.sections;
    const auxiliary=[initial_actions,monitoring,reassessment,disposition,output.selection.label.split(' · ')[0]];
    expect(auxiliary.join(' ')).not.toMatch(/Propuesta parcial (?:revisada|en simulación)|La vigilancia y las precauciones|La reevaluación y el seguimiento|Se conserva el destino/);
    expect(output.note.history.present_illness).not.toContain('Texto del clínico sin sección');
  }
  const marker=code==='es'?'Propuesta parcial original en español [es].':'Original: ES | Translation: pending';
  const target=note.language.split('-')[0]!;
  for(const field of [output.sections.medications,output.note.discharge!.report,output.sections.initial_actions]){
    expect(field).toContain(marker);
    if(code!=='es'){
      expect(field).toContain('Target: '+target);
      expect(field).toContain(languageNotice[target]);
      expect(target).toBe(code);
    }else expect(field).not.toContain('Translation: pending');
  }
  for(const field of [output.sections.medications,output.note.discharge!.report]){
    expect(field).toContain(current.adultPlanReview!.text);
  }
  const spanish=candidateExportProjection({...note,language:'es-ES'},current,{});
  expect(spanish.sections.initial_actions).toContain('original en español [es]');
  expect(spanish.sections.medications).not.toContain('Translation: pending');
  expect(current.workspaceFinal).toBe(original);
  fireEvent.click(screen.getByText('Modificar edad'));
  expect(episodePlanDocumentsCurrent(current)).toBe(false);
  expect(within(notice).getByRole('alert')).toBeVisible();
  checkLanguage();
  expect(()=>candidateExportProjection(structuredClone(rawNote) as ClinicalNotePayload,current,{})).toThrow('El plan conjunto necesita nueva revisión');
});
it('K1 · historia de 2,4 frente a 6,8 en una rama grave',async()=>{
  const close=await prepareCase('potassium-emergencies','hyper-severe',true);
  expect(close).toBeDisabled();
  expect(screen.getByTestId('guide-case-form')).toHaveTextContent(/2,4 mmol/);
  expect(current.adultPlanReview).toBeFalsy();
});
it('V1 · cruzar la ventana sin editar invalida solo la nueva exportación',async()=>{
  const id='upper-gi-bleeding',path=paths[id];
  const limit=Date.parse(path.checked+'T00:00:00Z')+path.days*86400000;
  const now=vi.spyOn(Date,'now').mockReturnValue(limit-1000);
  fireEvent.click(await prepareCase(id,'peptic'));
  expect(episodePlanDocumentsCurrent(current)).toBe(true);
  const original=current.workspaceFinal;
  now.mockReturnValue(limit);
  expect(episodePlanDocumentsCurrent(current)).toBe(false);
  expect(()=>candidateExportProjection(rawNote as ClinicalNotePayload,current,{})).toThrow('El plan conjunto necesita nueva revisión');
  expect(current.workspaceFinal).toBe(original);
});
describe('REN-03 · prórroga del propietario',()=>{
  const id='tension-pneumothorax' as const,DAY=86400000;
  const due=guideDeadline(id,0),end=due+20*DAY;
  const iso=(time:number)=>new Date(time).toISOString().slice(0,10);
  const extension={granted_by:'owner',granted_on:iso(due-8*DAY),until:iso(end-DAY),owner_response_literal:'x',
    evidence_reviewed:false,record:'r',limitations:'l'};
  const notice=(lang:string)=>guideExtensionNotice(id,lang)!.text;
  const at=(time:number)=>act(()=>{vi.setSystemTime(time);document.dispatchEvent(new Event('visibilitychange'));});

  it('sin prórroga, la guía vencida no permite vincular la propuesta',async()=>{
    vi.setSystemTime(due);
    expect(await prepareCase(id,'catheter')).toBeDisabled();
    expect(current.adultPlanReview).toBeFalsy();
  });
  it('con prórroga permite vincular, avisa en pantalla y en los documentos, y vence al terminar',async()=>{
    evidence.extensions={[id]:extension};
    vi.setSystemTime(due);
    const close=await prepareCase(id,'catheter');
    expect(close).toBeEnabled();
    fireEvent.click(close);
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    for(const text of [current.workspaceFinal,current.discharge.report])expect(text).toContain(notice('es'));
    const panel=screen.getByTestId('episode-plan-documents-status');
    expect(within(panel).getByRole('note')).toHaveTextContent(notice('es'));
    at(end-1);
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    at(end);
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    expect(within(panel).queryByRole('note')).toBeNull();
    expect(()=>candidateExportProjection(rawNote as ClinicalNotePayload,current,{})).toThrow('El plan conjunto necesita nueva revisión');
  });
  // Every active language: note panel, guide, language change during the episode, exported text and block at the end.
  it.each(LANGUAGES)('$code · cambio de idioma con prórroga: aviso, exportación y bloqueo al terminar',async({code})=>{
    evidence.extensions={[id]:extension};
    vi.setSystemTime(due);
    fireEvent.click(await prepareCase(id,'catheter'));
    const original=current.workspaceFinal,report=current.discharge.report;
    await act(async()=>{await i18n.changeLanguage(code);});
    expect(i18n.resolvedLanguage).toBe(code);
    const panel=screen.getByTestId('episode-plan-documents-status').querySelector('[data-evidence-extension]');
    const heading=document.querySelector('[data-testid="guide-episode"] > [data-evidence-extension]');
    for(const el of [panel,heading]){
      expect(el).toBeVisible();
      expect(el).toHaveAttribute('lang',code);
      expect(el).toHaveAttribute('dir',textDirection(code));
      expect(el).toHaveTextContent(extensionCopy.notices[code as keyof typeof extensionCopy.notices].text
        .replace('{checked}',guidePaths[id].checked).replace('{until}',extension.until));
    }
    // The language does not rewrite the reviewed documents, reopen the review or lift the block.
    expect([current.workspaceFinal,current.discharge.report]).toEqual([original,report]);
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    const note=reviewedNote(code),output=candidateExportProjection(note,current,{});
    for(const field of [output.sections.medications,output.note.discharge!.report])expect(field).toContain(notice('es'));
    at(end);
    expect(document.querySelector('[data-evidence-extension]')).toBeNull();
    expect([current.workspaceFinal,current.discharge.report]).toEqual([original,report]);
    expect(()=>candidateExportProjection(note,current,{})).toThrow('El plan conjunto necesita nueva revisión');
  });
  it('una propuesta cerrada antes de la prórroga exige una nueva revisión con el aviso',async()=>{
    evidence.extensions={[id]:extension};
    vi.setSystemTime(due-1000);
    fireEvent.click(await prepareCase(id,'catheter'));
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    expect(current.workspaceFinal).not.toContain('prorrogó');
    at(due);
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    const ui=within(screen.getByTestId('guide-case-form'));
    for(const el of ui.queryAllByText('Revisar actuación'))fireEvent.click(el);
    fireEvent.click(ui.getByText('Vincular actuaciones revisadas'));
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    expect(current.workspaceFinal.split(notice('es'))).toHaveLength(2);
  });
});
describe('IMP-12 · circuito sintético',()=>{
  it.each(guideKeys)('accede a %s desde guía, exige revisión y retira al editar el episodio',async id=>{
    mount(id);
    const ui=await enter();
    const branch=guideBranches(id)[0]!;
    const close=ui.getByText('Vincular actuaciones revisadas');
    expect(close).toBeDisabled();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:branch.id}});
    const checkboxes=ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check'));
    expect(checkboxes.length).toBe(branch.checks.length);
    for(const el of checkboxes)fireEvent.change(el,{target:{value:'yes'}});
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    expect(close).toBeDisabled();
    expect(screen.getByTestId('plan')).toBeEmptyDOMElement();
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    expect(close).toBeEnabled();
    fireEvent.click(close);
    expect(screen.getByTestId('refs')).toHaveTextContent('"catalog":"guide"');
    for(const key of ['plan','note','report']){
      expect(screen.getByTestId(key)).toHaveTextContent('IMP-12');
      expect(screen.getByTestId(key)).not.toHaveTextContent('Fuente sin referencia');
    }
    fireEvent.click(screen.getByText('Modificar edad'));
    for(const key of ['plan','note','report'])expect(screen.getByTestId(key)).not.toHaveTextContent('IMP-12');
    expect(screen.getByLabelText('Rama clínica')).toHaveValue('');
  },15000);
  const cases=guideKeys.flatMap(id=>guideBranches(id).map(branch=>({id,branch})));
  async function reviewedBranch({id,branch}:typeof cases[number]){
      mount(id);
      if(branch.id==='hyper-severe')fireEvent.click(screen.getByText('Cargar valor concordante'));
      const ui=await enter();
      const select=ui.getByLabelText('Rama clínica');
      const k=branch.id==='hypo-oral'?'3,2':branch.id==='hypo-iv'?'2,4':'6,8';
      if(id==='potassium-emergencies'){
        fireEvent.change(ui.getByLabelText('Potasio medido'),{target:{value:k}});
        fireEvent.click(ui.getByLabelText('mmol/L'));
        if(branch.id==='hyper-severe'){
          fireEvent.click(ui.getByLabelText('Informe de laboratorio'));
          fireEvent.change(ui.getByLabelText('Fecha de muestra'),{target:{value:'2026-12-13'}});
          fireEvent.change(ui.getByLabelText('Hora de muestra'),{target:{value:'15:10'}});
        }
      }
      fireEvent.change(select,{target:{value:branch.id}});
      for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
      fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
      for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
      fireEvent.click(ui.getByText('Vincular actuaciones revisadas'));
      expect(episodePlanDocumentsCurrent(current)).toBe(true);
      const receipt=current.adultPlanReview!;
      const note=structuredClone(rawNote) as ClinicalNotePayload;
      note.encounter.encounter_id=current.encounter;
      note.language='es-ES';
      note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
      note.evidence_refs=receipt.evidenceRefs;
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/privacidad/);
      Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
        source_metadata_checked:true,burned_in_identifiers_checked:true});
      Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
      return {ui,select,k,receipt,note};
  }
  it('avisa de un bloque previo sin vincular antes de confirmar la nueva propuesta',async()=>{
    mount('upper-gi-bleeding');
    fireEvent.click(screen.getByText('Pegar cierre previo'));
    const ui=await enter();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:'peptic'}});
    expect(ui.getAllByText(/bloque de propuesta anterior sin vincular/).length).toBeGreaterThan(0);
    expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
    expect(current.plan).toBe('Fin de la propuesta terapéutica revisada.');
  });
  it.each(guideKeys)('%s · coteja episodio, alta y fuentes antes de proyectar',async id=>{
    const {note}=await reviewedBranch(cases.find(c=>c.id===id)!);
    const project=(payload:ClinicalNotePayload)=>candidateExportProjection(payload,current,{});
    const refs=note.evidence_refs!;
    expect(refs.length).toBeGreaterThan(0);
    expect(project(structuredClone(note)).note.encounter.encounter_id).toBe(current.encounter);
    const changes:Partial<ClinicalNotePayload>[]=[
      {encounter:{...note.encounter,encounter_id:crypto.randomUUID()}},
      {discharge:undefined},
      ...(['report','treatment','instructions','follow_up','warning_signs'] as const).map(field=>({
        discharge:{...note.discharge!,[field]:'EDICIÓN AJENA A LA REVISIÓN'},
      })),
      {evidence_refs:[]},
      {evidence_refs:[...refs,refs[0]!]},
      {evidence_refs:[{...refs[0]!,id:'ajena'},...refs.slice(1)]},
      {evidence_refs:[{id:refs[0]!.id,catalog:'acute'},...refs.slice(1)]},
    ];
    for(const change of changes)expect.soft(()=>project({...note,...change})).toThrow(/revisión/);
    expect(project(note).note.evidence_refs).toEqual(refs);
  });

  it.each(guideKeys)('%s · rechaza una segunda copia editada antes de proyectar el informe',async id=>{
    const {note}=await reviewedBranch(cases.find(c=>c.id===id)!);
    const part=current.adultPlanDocuments!.parts.report;
    const copy=part.segment.trimStart().replace('Vigilancia y reevaluación','EDICIÓN SINTÉTICA');
    const report=current.discharge.report+'\n'+copy;
    const ambiguous={...current,discharge:{...current.discharge,report}};
    expect(episodePlanDocumentsCurrent(ambiguous)).toBe(false);
    expect(()=>candidateExportProjection(note,ambiguous,{})).toThrow(/revisión/);
    const altered={...current,adultPlanReview:{...current.adultPlanReview!,text:current.adultPlanReview!.text+' EDICIÓN'}};
    expect(()=>candidateExportProjection(note,altered,{})).toThrow(/revisión/);
    const projection=candidateExportProjection(note,current,{});
    const heading='Propuesta parcial revisada del episodio (no acredita administración ni pauta domiciliaria)';
    expect(current.discharge.report).toContain(heading);
    expect(projection.note.discharge!.report).toContain(heading);
    expect(current.discharge.report).not.toContain('Plan revisado del episodio');
  });
  it.each(cases)('$id / $branch.id · cambiar de interfaz conserva la nota y permite invalidar por edad',async scenario=>{
    const {note,receipt}=await reviewedBranch(scenario);
    const original=current.workspaceFinal;
    const expected=new Map<ClinicalNotePayload['language'],ReturnType<typeof candidateExportProjection>>();
    for(const language of ['es-ES','pt-PT','zh','en'] as const){
      expected.set(language,candidateExportProjection({...note,language},current,{}));
    }
    for(const {code} of LANGUAGES){
      await act(async()=>{await i18n.changeLanguage(code);});
      expect(i18n.resolvedLanguage).toBe(code);
      expect(episodePlanDocumentsCurrent(current)).toBe(true);
      expect(current.workspaceFinal).toBe(original);
      for(const [language,baseline] of expected){
        const result=candidateExportProjection({...note,language},current,{});
        expect(result).toEqual(baseline);
        expect(result.sections.medications).toContain(receipt.text);
        expect(result.note.discharge!.report).toContain(receipt.text);
      }
    }
    fireEvent.click(screen.getByText('Modificar edad'));
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    for(const language of expected.keys()){
      expect(()=>candidateExportProjection({...note,language},current,{})).toThrow(/revisión/);
    }
  },20000);
  it.each(cases)(
    '$id / $branch.id · revisión, privacidad y coherencia del documento exportable',async({id,branch})=>{
      const {ui,select,k,receipt,note}=await reviewedBranch({id,branch});
      const projection=candidateExportProjection(note,current,{});
      expect(projection.sections.medications).toContain(receipt.text);
      expect(projection.note.discharge!.report).toContain(receipt.text);
      expect(projection.note.evidence_refs?.length).toBeGreaterThan(0);
      expect(projection.note.evidence_refs?.every(ref=>ref.catalog==='guide')).toBe(true);
      expect(receipt.text).not.toContain('Fuente sin referencia');
      expect(receipt.text).toContain(branch.label);
      for(const text of [current.workspaceFinal,current.discharge.report,projection.sections.medications,projection.note.discharge!.report]){
        expect(text).toContain('Vigilancia y reevaluación');
        expect(text).toContain('Destino y seguimiento');
        expect(text).toContain('Sin líneas farmacológicas individualizadas');
        if(branch.id==='percutaneous'){
          expect(text).toContain('La preparación no acredita un drenaje realizado');
          expect(text).not.toContain('pigtail');
          for(const term of ['<500 mL','(PDS)','detener la evacuación','inferior a 30 mL/24 h','sin retirada automática'])
            expect(text).toContain(term);
        }
        if(branch.id==='catheter')expect(text).toContain('acodamiento, longitud y posición');
        if(branch.id==='open')expect(text).toContain('desplazamiento, fuga, obstrucción o sangrado');
        if(branch.id==='hypo-iv')expect(text).toContain('Sin presentación de KCl seleccionada');
        if(branch.id==='organ-injury')expect(text).toContain('Sin perfil antihipertensivo individualizado');
        if(branch.id==='variceal'){
          expect(text).toContain('Si se confirma GOV2 o IGV1');
          expect(text).toContain('TIPS de rescate');
          expect(text).toContain('TIPS precoz');
          expect(text).not.toMatch(/HVPG|Child-Pugh/);
          expect(text).toContain('Sin vasoactivo individualizado');
          expect(text).toContain('Sin técnica de control del foco seleccionada');
        }
        if(branch.id==='peptic')expect(text).not.toMatch(/GOV2|IGV1|TIPS de rescate/);
        if(branch.id==='hsv')expect(text).not.toContain('El control auditivo');
        if(branch.id.startsWith('bacterial-'))expect(text).toContain('El control auditivo no sustituye la revisión general de secuelas');
      }
      if(id==='cns-infection'){
        for(const text of [current.workspaceFinal,projection.sections.medications,projection.note.discharge!.report]){
          if(branch.id==='hsv')expect(text).not.toMatch(/Listeria|audiológica|implante coclear|cita con lugar y hora|4 semanas siguientes al alta/);
          else {
            expect(text).toContain('edad >60 años, embarazo, tratamiento inmunosupresor');
            expect(text).toContain('solo si el paciente puede recibir betalactámicos, añadir ampicilina o amoxicilina IV a la pauta empírica inicial');
            expect(text).toContain('recomendación fuerte, certeza muy baja');
            expect(text).toContain('evitar esta clase');
            expect(text).toContain('alternativa activa frente a Listeria, sin inferirla');
            expect(text).toContain('4 semanas siguientes al alta');
            expect(text).toContain('cita con lugar y hora antes de salir del centro');
            expect(text).toContain('Si el cribado formal previo al alta fue normal, repetir');
            expect(text).toContain('rehabilitación auditiva o a valoración de implante coclear');
            expect(text).toContain('sin retrasar la evaluación ni el tratamiento agudo');
            expect(text).not.toMatch(/ampicilina 2 g|ceftriaxona 2 g/i);
          }
        }
      }
      expect(receipt.text).not.toMatch(/Trandate|Normon|Hikma|mg\/kg|mg\/mL|14–21 días/u);
      if(id==='potassium-emergencies'){
        expect(receipt.text).toContain(k+' mmol/L');
        if(branch.id==='hyper-severe'){
          expect(receipt.text).toContain('Informe de laboratorio · 2026-12-13 · 15:10');
          fireEvent.change(ui.getByLabelText('Hora de muestra'),{target:{value:'15:11'}});
          expect(episodePlanDocumentsCurrent(current)).toBe(false);
        }else expect(receipt.text).toContain('Hora no documentada');
        for(const value of ['4,3',k])fireEvent.change(ui.getByLabelText('Potasio medido'),{target:{value}});
        expect(episodePlanDocumentsCurrent(current)).toBe(false);
        expect(ui.getByRole('checkbox',{name:/He revisado el alcance/})).not.toBeChecked();
        expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
      }
      fireEvent.change(select,{target:{value:''}});
      fireEvent.change(select,{target:{value:branch.id}});
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      expect(current.workspaceFinal).not.toContain(receipt.text);
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
    },15000);
  it('HDA · no permite vincular profilaxis sin conciliar la alergia y conserva la rama sin ella',async()=>{
    mount('upper-gi-bleeding');
    fireEvent.click(screen.getByText('Antecedente ambiguo'));
    const ui=await enter();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:'variceal'}});
    const include=ui.getByLabelText(/Incluir en la simulación/);
    fireEvent.click(include);
    for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
    const review=()=>{
      fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
      for(const el of ui.queryAllByText('Revisar actuación'))fireEvent.click(el);
      return ui.getByText('Vincular actuaciones revisadas');
    };
    expect(review()).toBeDisabled();
    expect(ui.getAllByText(/Conciliar alergia a betalactámicos/).length).toBeGreaterThan(0);
    fireEvent.click(include);
    const close=review();
    expect(close).toBeEnabled();
    fireEvent.click(close);
    expect(current.adultPlanReview).toBeTruthy();
    expect(current.workspaceFinal).not.toMatch(/ceftriaxona/iu);
    expect(current.workspaceFinal).toContain('Conciliar la alergia');
  });
  it.each(['esophageal','gastric'])('HDA · exclusión, doble revisión y retirada de %s',async focusId=>{
    mount('upper-gi-bleeding');
    const ui=await enter();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:'variceal'}});
    const choices=guideChoices('variceal');
    const focus=choices.find(c=>c.id===focusId)!;
    const drug=choices.find(c=>c.id==='octreotide')!;
    const excluded=choices.find(c=>c.id==='terlipressin')!;
    fireEvent.click(ui.getByText(/Otras alternativas valoradas/));
    const group=within(ui.getByRole('group',{name:'No seleccionada · '+excluded.label}));
    fireEvent.click(group.getByLabelText('Contraindicación presente'));
    const blocked=()=>ui.getByRole('radio',{name:/^Terlipresina ante/});
    expect(blocked()).toBeDisabled();
    fireEvent.click(ui.getByLabelText(drug.label));
    fireEvent.click(ui.getByLabelText(drug.confirm));
    fireEvent.click(ui.getByLabelText(focus.label));
    expect(blocked()).toBeDisabled();
    expect(ui.getByLabelText(drug.confirm)).not.toBeChecked();
    fireEvent.click(ui.getByLabelText(focus.confirm));
    for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
    const close=ui.getByText('Vincular actuaciones revisadas');
    expect(close).toBeDisabled();
    fireEvent.click(ui.getByLabelText(drug.confirm));
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    expect(close).toBeEnabled();
    fireEvent.click(close);
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    for(const text of [current.workspaceFinal,current.discharge.report]){
      expect(text).toContain(drug.detail);
      expect(text).toContain(focus.detail);
      expect(text).toContain(excluded.label+' — Contraindicación presente');
      expect(text).not.toContain(excluded.detail);
      expect(text).not.toContain('Valorar terlipresina');
    }
    fireEvent.click(group.getByText('Retirar motivo'));
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    expect(blocked()).toBeEnabled();
    expect(close).toBeDisabled();
  });
  it.each(guideKeys.flatMap(id=>guideBranches(id).flatMap(branch=>{
    const choices=guideChoices(branch.id);
    return (choices.length?choices:[undefined]).flatMap(choice=>['antes','después'].map(order=>({id,branch,choice,order})));
  }).filter(({id,choice})=>choice||id==='tension-pneumothorax')))('$id / $branch.id · $choice.id · intervención manual y retirada · descarte $order',async({id,branch,choice,order})=>{
    mount(id);
    const ui=await enter();
    const change=(label:string,value:string)=>fireEvent.change(ui.getByLabelText(label),{target:{value}});
    change('Rama clínica',branch.id);
    if(id==='potassium-emergencies'){
      change('Potasio medido',choice?.id==='oral-mild'?'3,2':branch.id.startsWith('hypo')?'2,8':'6,8');
      fireEvent.click(ui.getByLabelText('mmol/L'));
      fireEvent.click(ui.getByLabelText('Informe de laboratorio'));
      change('Fecha de muestra','2026-12-13');
      change('Hora de muestra','15:10');
    }
    const discarded=otherAlternatives(id,branch.id,choice?.id)[0]!;
    fireEvent.click(ui.getByText(/Otras alternativas valoradas/));
    const group=ui.getByRole('group',{name:'No seleccionada · '+discarded.label});
    if(order==='antes')fireEvent.click(within(group).getByLabelText(reviewReasons[2]));
    if(choice){
      expect(ui.getByLabelText(choice.label)).not.toBeChecked();
      fireEvent.click(ui.getByLabelText(choice.label));
      expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
      expect(screen.getByTestId('guide-case-form').querySelector('[data-medication]')).toBeNull();
      if(choice.id==='pump'){
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Producto y jurisdicción de KCl IV','local');
        expect(ui.getByLabelText('Revisión renal del producto')).toBeDisabled();
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Producto y jurisdicción de KCl IV','es-60354');
        change('Revisión renal del producto','hold');
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Revisión renal del producto','clear');
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Diuresis para esta presentación','postoperative-oliguria');
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Diuresis para esta presentación','verified');
        const review='Otras contraindicaciones de Braun';
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change(review,'acidosis');
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change(review,'excluded');
        expect(ui.getByLabelText(choice.confirm)).toBeEnabled();
        fireEvent.click(ui.getByLabelText(choice.confirm));
        change(review,'sparing');
        expect(ui.getByLabelText(choice.confirm)).not.toBeChecked();
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Producto y jurisdicción de KCl IV','es-61371');
        expect(ui.queryByLabelText(review)).toBeNull();
        expect(ui.getByLabelText(choice.confirm)).not.toBeChecked();
        expect(ui.getByLabelText('Revisión renal del producto')).toHaveValue('');
        expect(ui.getByLabelText('Diuresis para esta presentación')).toHaveValue('');
        change('Revisión renal del producto','clear');
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Diuresis para esta presentación','postoperative-oliguria');
        expect(ui.getByLabelText(choice.confirm)).toBeDisabled();
        change('Diuresis para esta presentación','verified');
        expect(ui.getByLabelText(choice.confirm)).toBeEnabled();
      }
      fireEvent.click(ui.getByLabelText(choice.confirm));
    }else{
      expect(id).toBe('tension-pneumothorax');
      fireEvent.click(ui.getByLabelText('Lado derecho'));
      change('Sitio anatómico previsto','Intercostal lateral');
      change('Material o dispositivo previsto',pleuralDevice(branch.id));
      fireEvent.click(ui.getByLabelText(/Confirmo la concordancia/));
    }
    if(order==='después')fireEvent.click(within(group).getByLabelText(reviewReasons[2]));
    expect(within(group).getByLabelText(reviewReasons[2])).toBeChecked();
    for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))if(el.querySelector('option[value="yes"]'))fireEvent.change(el,{target:{value:'yes'}});
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    const close=ui.getByText('Vincular actuaciones revisadas');
    expect(close).toBeEnabled();
    fireEvent.click(close);
    const receipt=current.adultPlanReview!;
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    const note=structuredClone(rawNote) as ClinicalNotePayload;
    note.encounter.encounter_id=current.encounter;
    note.language='es-ES';
    note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
    note.evidence_refs=receipt.evidenceRefs;
    Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
      source_metadata_checked:true,burned_in_identifiers_checked:true});
    Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
    const projection=candidateExportProjection(note,current,{});
    const expected=choice?.detail??'lado derecho · sitio previsto Intercostal lateral · material previsto '+pleuralDevice(branch.id);
    for(const doc of [current.workspaceFinal,current.discharge.report,projection.sections.medications,projection.note.discharge!.report]){
      expect(doc).toContain(expected);
      if(choice?.id==='pump'){
        expect(doc).toContain('Meinsol');
        expect(doc).toContain('Garantizar y monitorizar la diuresis');
        expect(doc).not.toContain('Braun');
      }
      expect(doc).toContain(discarded.label+' — '+reviewReasons[2]);
      expect(doc).toContain(pendingScope[id]);
      expect(doc).toContain('Criterios de selección confirmados');
      expect(doc).not.toContain(reviewReasons[3]);
      if(choice?.line)expect(doc).toContain(choice.line.dose);
      for(const other of guideChoices(branch.id))if(other!==choice)expect(doc).not.toContain(other.detail);
    }
    if(choice)fireEvent.click(ui.getByText('Retirar alternativa'));
    else {
      change('Material o dispositivo previsto','');
      fireEvent.click(ui.getByText('Retirar detalle técnico'));
    }
    expect(within(group).getByLabelText(reviewReasons[2])).toBeChecked();
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    expect(current.workspaceFinal).not.toContain(expected);
    expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
  },15000);
  it('HDA · elegir una alternativa ya valorada solo retira su propio descarte',async()=>{
    mount('upper-gi-bleeding');
    const ui=await enter();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:'variceal'}});
    fireEvent.click(ui.getByText(/Otras alternativas valoradas/));
    const byId=(id:string)=>guideChoices('variceal').find(c=>c.id===id)!;
    const reason=(id:string)=>within(ui.getByRole('group',{name:'No seleccionada · '+byId(id).label})).getByLabelText(reviewReasons[2]);
    fireEvent.click(reason('gastric'));
    fireEvent.click(reason('octreotide'));
    fireEvent.click(ui.getByLabelText(byId('octreotide').label));
    expect(reason('gastric')).toBeChecked();
    expect(ui.getByText(/Otras alternativas valoradas/)).toHaveTextContent('1 documentada');
    fireEvent.click(ui.getByText('Retirar alternativa'));
    expect(reason('octreotide')).not.toBeChecked();
    expect(reason('gastric')).toBeChecked();
    expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
  });
  it.each(guideKeys)('%s · retirar y volver a indicar un motivo no recupera una revisión',async id=>{
    const [first,second]=guideBranches(id);
    const close=await prepareCase(id,first!.id);
    expect(close).toBeEnabled();
    const ui=within(screen.getByTestId('guide-case-form'));
    fireEvent.click(ui.getByText(/Otras alternativas valoradas/));
    const group=ui.getByRole('group',{name:'No seleccionada · '+second!.label});
    fireEvent.click(within(group).getByLabelText(reviewReasons[3]));
    expect(close).toBeDisabled();
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    fireEvent.click(close);
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    expect(current.workspaceFinal).toContain(reviewReasons[3]);
    fireEvent.click(within(group).getByText('Retirar motivo'));
    expect(current.workspaceFinal).not.toContain(reviewReasons[3]);
    fireEvent.click(within(group).getByLabelText(reviewReasons[3]));
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    expect(close).toBeDisabled();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:second!.id}});
    expect(ui.getByText(/Otras alternativas valoradas/)).toHaveTextContent('0 documentadas');
  });
  it.each(guideKeys)('%s · consultar otra rama no modifica ni confirma la propuesta',async id=>{
    mount(id);
    const ui=await enter();
    const [first,second]=guideBranches(id);
    const select=ui.getByLabelText('Rama clínica');
    fireEvent.change(select,{target:{value:first!.id}});
    fireEvent.click(ui.getByText('Consultar otras ramas y fichas sin cambiar la propuesta'));
    const ref=screen.getByTestId('reference-plan-document');
    ref.querySelector('details')!.open=false;
    const previous=current.adultPlanDrafts[id];
    fireEvent.click(ui.getByText('Consultar · '+second!.label));
    expect(ref.querySelector('[data-alternative="'+second!.id+'"]')).toHaveFocus();
    if(id==='tension-pneumothorax'){
      fireEvent.click(ui.getByText('Ficha · Toracostomía digital'));
      expect(ref.querySelector('[data-guide-procedure="PROC-THX-002"]')).toHaveFocus();
    }
    fireEvent.click(screen.getByText('Ir a la propuesta del episodio'));
    expect(ui.getByText('Propuesta para el episodio')).toHaveFocus();
    expect(select).toHaveValue(first!.id);
    expect(current.adultPlanDrafts[id]).toEqual(previous);
    expect(current.adultPlanReview).toBeFalsy();
    expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
  });
  it.each(['catheter','open'])('%s · cambiar de lado elimina los datos técnicos y exige nueva revisión',async branch=>{
    mount('tension-pneumothorax');
    const ui=await enter();
    const change=(label:string,value:string)=>fireEvent.change(ui.getByLabelText(label),{target:{value}});
    change('Rama clínica',branch);
    fireEvent.click(ui.getByLabelText('Lado derecho'));
    const site='Sitio anatómico previsto',device='Material o dispositivo previsto';
    change(site,'Intercostal lateral');
    change(device,pleuralDevice(branch));
    const review=()=>{
      expect(ui.getByLabelText(/Confirmo la concordancia/)).not.toBeChecked();
      fireEvent.click(ui.getByLabelText(/Confirmo la concordancia/));
      for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
      fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
      for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
      fireEvent.click(ui.getByText('Vincular actuaciones revisadas'));
    };
    review();
    expect(current.workspaceFinal).toContain('lado derecho · sitio previsto Intercostal lateral');
    const project=(language:ClinicalNotePayload['language']='es-ES')=>{
      const note=structuredClone(rawNote) as ClinicalNotePayload;
      note.encounter.encounter_id=current.encounter;
      note.language=language;
      note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
      note.evidence_refs=current.adultPlanReview?.evidenceRefs??[];
      Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
        source_metadata_checked:true,burned_in_identifiers_checked:true});
      Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
      return candidateExportProjection(note,current,{});
    };
    expect(project().sections.medications).toContain('lado derecho · sitio previsto Intercostal lateral');
    fireEvent.click(ui.getByLabelText('Lado izquierdo'));
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    expect(project).toThrow(/revisión/);
    expect(ui.getByLabelText(site)).toHaveValue('');
    expect(ui.getByLabelText(device)).toHaveValue('');
    expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
    expect(ui.getByLabelText('Lado izquierdo')).toBeChecked();
    change(site,'Intercostal lateral');
    change(device,pleuralDevice(branch));
    review();
    const output=project();
    for(const {code} of LANGUAGES){
      await act(async()=>{await i18n.changeLanguage(code);});
      const language=documentLanguage(code);
      const translated=project(language);
      for(const text of [translated.sections.medications,translated.note.discharge!.report]){
        expect(text).toContain('lado izquierdo · sitio previsto Intercostal lateral · material previsto '+pleuralDevice(branch));
        expect(text).not.toMatch(/lado derecho · sitio previsto/);
      }
    }
    for(const text of [current.workspaceFinal,output.sections.medications,output.note.discharge!.report]){
      expect(text).toContain('lado izquierdo · sitio previsto Intercostal lateral · material previsto '+pleuralDevice(branch));
      expect(text).not.toMatch(/lado derecho · sitio previsto/);
    }
  },15000);
  it('no admite la indicación técnica con material incompleto',async()=>{
    mount('tension-pneumothorax');
    const ui=await enter();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:'catheter'}});
    fireEvent.click(ui.getByLabelText('Lado derecho'));
    for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
    expect(ui.getByText(/Completar lado/)).toBeVisible();
    expect(current.adultPlanReview).toBeFalsy();
  });
  it('entra desde el episodio, descarta una rama excluida y limpia controles al cambiar de rama',async()=>{
    mount();
    const id='potassium-emergencies';
    fireEvent.click(await screen.findByRole('button',{name:titles[id][0]!}));
    const ui=await enter();
    const [one,two]=guideBranches(id);
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:one!.id}});
    fireEvent.change(ui.getAllByRole('combobox')[1]!,{target:{value:'no'}});
    expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:two!.id}});
    expect(ui.getAllByRole('combobox')[1]).toHaveValue('');
    expect(screen.getByTestId('plan')).toBeEmptyDOMElement();
  });
});

it.each(guideKeys)('%s · O-1 avisa en el idioma activo antes de abrir el original',async id=>{
  mount(id);
  fireEvent.click(screen.getByText('Pegar cierre previo'));
  const ui=await enter();
  fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:guideBranches(id)[0]!.id}});
  expect(ui.getByText(/bloque de propuesta anterior sin vincular/)).toBeVisible();
  for(const {code,dir} of LANGUAGES.filter(l=>l.code!=='es')){
    await act(async()=>{await i18n.changeLanguage(code);});
    const pane=screen.getByTestId('guide-episode').querySelector('[data-translation-status="pending"]')!;
    const alert=pane.querySelector(':scope > [role="alert"]');
    expect(alert).toBeVisible();
    expect(alert).toHaveTextContent(guideLabels(code).unlinked);
    expect(alert).not.toHaveTextContent(guideLabels('es').unlinked);
    expect(pane).toHaveAttribute('dir',dir);
    expect(pane).toHaveAttribute('lang',code);
    const panel=pane.querySelector('details')!;
    expect(panel.open).toBe(false);
    fireEvent.click(panel.querySelector('summary')!);
    const form=within(screen.getByTestId('guide-case-form'));
    expect(form.getByText(guideLabels('es').unlinked)).toBeVisible();
    expect(form.getByText('Vincular actuaciones revisadas')).toBeDisabled();
    expect(current.plan).toBe('Fin de la propuesta terapéutica revisada.');
    expect(current.adultPlanReview).toBeFalsy();
  }
});

it.each(guideKeys)('%s · cada idioma requiere abrir expresamente el original',async id=>{
  mount(id);
  await enter();
  for(const {code:lang} of LANGUAGES.filter(l=>l.code!=='es')){
    const labels=guideLabels(lang);
    await act(async()=>{await i18n.changeLanguage(lang);});
    const episode=screen.getByTestId('guide-episode');
    const notice=episode.querySelector('[data-translation-status="pending"] > [role="note"]');
    expect(notice).toBeVisible();
    expect(notice).toHaveTextContent(labels.original);
    expect(notice).toHaveTextContent(labels.simulation);
    expect(episode.querySelector('[data-translation-status="pending"] > [role="alert"]')).toBeNull();
    expect(notice!.parentElement).toHaveAttribute('lang',lang);
    expect(notice!.parentElement).toHaveAttribute('dir',lang==='ar'?'rtl':'ltr');
    expect(within(episode).getByText(labels.back)).toBeVisible();
    const panel=episode.querySelector<HTMLDetailsElement>('[data-translation-status="pending"] > details')!;
    expect(panel.open).toBe(false);
    expect(panel.querySelector('summary')).toHaveTextContent(labels.openEs);
    expect(panel).toContainElement(screen.getByTestId('reference-plan-document'));
    expect(panel).toContainElement(screen.getByTestId('guide-case-form'));
    fireEvent.click(panel.querySelector('summary')!);
    expect(panel.open).toBe(true);
    expect(current.adultPlanReview).toBeFalsy();
  }
});
it.each(regimens('organ-injury').filter(p=>p.trandate))('D-HTA · $id no permite confirmar Trandate ante alergia a la marca',async profile=>{
  mount('hypertensive-emergencies');
  fireEvent.click(screen.getByText('Alergia a Trandate'));
  const ui=await enter();
  const change=(label:string|RegExp,value:string)=>fireEvent.change(ui.getByLabelText(label),{target:{value}});
  change('Rama clínica','organ-injury');
  const option=guideChoices('organ-injury').find(c=>c.id===profile.option)!;
  fireEvent.click(ui.getByLabelText(option.label));
  fireEvent.click(ui.getByLabelText(option.confirm));
  change(/Producto, fase o técnica/,profile.id);
  change(/Asma, EPOC/,'excluded');
  change(/Tras revisar FC/,'excluded');
  expect(ui.getByLabelText(profile.check)).toBeDisabled();
  expect(ui.getAllByText(/Conciliar la alergia a labetalol/).length).toBeGreaterThan(0);
  expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
  expect(current.adultPlanReview).toBeFalsy();
});

const manualProfiles=guideKeys.flatMap(id=>guideBranches(id).flatMap(branch=>regimens(branch.id).map(profile=>({id,branch,profile}))));
it.each(manualProfiles.flatMap(row=>{
  const variants=[{...row,edit:'modalidad'}];
  if(row.id==='tension-pneumothorax')variants.push({...row,edit:'lado'});
  if(row.profile.id.startsWith('hikma-')&&row.profile.id!=='hikma-dialysis')variants.push({...row,edit:'ClCr'});
  if(row.profile.product)variants.push({...row,edit:'producto'});
  if(row.profile.id==='normon-meningitis'){
    variants.push({...row,edit:'anafilaxia'},{...row,edit:'antecedente'});
  }
  if(row.profile.id.startsWith('trandate-'))variants.push({...row,edit:'bolo/perfusión'});
  if(row.id==='cardiac-tamponade-pericardial-emergency')variants.push({...row,edit:'abordaje'});
  return variants;
}))(
  'modalidad manual · $branch.id / $profile.id · revisión y exportación · editar $edit',async({id,branch,profile,edit})=>{
    mount(id);
    const pid=profile.id;
    if(pid==='normon-meningitis')fireEvent.click(screen.getByText(edit==='antecedente'?'Alergia a vancomicina':'Alergias descartadas'));
    const weight=pid==='glypressin-under'?'48':pid==='glypressin-over'?'80':'70';
    const cl=({'hikma-low':'15','hikma-intermediate':'50','hikma-very-low':'7'} as Record<string,string>)[pid]??'85';
    fireEvent.click(screen.getByText('Datos renales '+weight+' '+cl));
    const ui=await enter();
    const change=(label:string|RegExp,value:string)=>fireEvent.change(ui.getByLabelText(label),{target:{value}});
    change('Rama clínica',branch.id);
    if(id==='potassium-emergencies'){
      change('Potasio medido',profile.product?'2,4':'6,8');
      fireEvent.click(ui.getByLabelText('mmol/L'));
      fireEvent.click(ui.getByLabelText('Informe de laboratorio'));
      change('Fecha de muestra','2026-12-13');
      change('Hora de muestra','15:10');
    }
    if(id==='tension-pneumothorax'){
      fireEvent.click(ui.getByLabelText('Lado derecho'));
      change('Sitio anatómico previsto','Intercostal lateral');
      change('Material o dispositivo previsto',pleuralDevice(branch.id));
    }
    const choices=guideChoices(branch.id);
    const option=choices.find(c=>c.id===(pid==='normon-meningitis'?'steroid':profile.option));
    if(option)fireEvent.click(ui.getByLabelText(option.label));
    if(profile.product){
      change('Producto y jurisdicción de KCl IV',profile.product);
      change('Revisión renal del producto','clear');
      change('Diuresis para esta presentación','verified');
      if(profile.product==='es-60354')change('Otras contraindicaciones de Braun','excluded');
    }
    if(pid==='gp-pharm'){
      const focus=choices.find(c=>c.id==='esophageal')!;
      fireEvent.click(ui.getByLabelText(focus.label));
      fireEvent.click(ui.getByLabelText(focus.confirm));
    }
    if(option)fireEvent.click(ui.getByLabelText(option.confirm));
    const picker=ui.getByLabelText(/Producto, fase o técnica/);
    expect(picker).toHaveValue('');
    fireEvent.change(picker,{target:{value:pid}});
    if(id==='tension-pneumothorax'){
      for(const site of ['Lateral izquierda','hemitórax (E)','hemitórax izdo.','hemitórax izqdo.','hemitórax izda.','hemitórax E','ambos lados','hemitórax dch.']){
        fireEvent.click(ui.getByLabelText(site.endsWith('dch.')?'Lado izquierdo':'Lado derecho'));
        change('Sitio anatómico previsto',site);
        change('Material o dispositivo previsto',pleuralDevice(branch.id));
        fireEvent.change(picker,{target:{value:pid}});
        expect(ui.getByLabelText(profile.check)).toBeDisabled();
        expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
        expect(current.adultPlanReview).toBeFalsy();
      }
      change('Sitio anatómico previsto','Intercostal lateral');
      change('Material o dispositivo previsto','Equipo R/L');
      fireEvent.change(picker,{target:{value:pid}});
      expect(ui.getByLabelText(profile.check)).toBeDisabled();
      expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
      expect(current.adultPlanReview).toBeFalsy();
      fireEvent.click(ui.getByLabelText('Lado derecho'));
      change('Material o dispositivo previsto',pleuralDevice(branch.id));
      change('Sitio anatómico previsto','Intercostal lateral');
      expect(ui.getByLabelText(/Confirmo la concordancia/)).not.toBeChecked();
      fireEvent.click(ui.getByLabelText(/Confirmo la concordancia/));
      fireEvent.change(picker,{target:{value:pid}});
    }
    if(profile.product&&option){
      change('Volumen de diluyente retenido antes de añadir KCl (mL)','490');
      change('Volumen final tras dilución (mL)','500');
      change('Cantidad propuesta de potasio (mmol)','20');
      change('Concentración final (mmol/L)','40');
      change('Ritmo de potasio (mmol/h)','10');
      change('Aporte diario total incluido el propuesto (mmol)','60');
      expect(ui.getByLabelText(option.confirm)).not.toBeChecked();
      fireEvent.click(ui.getByLabelText(option.confirm));
    }
    if(profile.trandate){
      const confirm=ui.getByLabelText(profile.check);
      expect(confirm).toBeDisabled();
      change(/Asma, EPOC/,'present');
      change(/Tras revisar FC/,'excluded');
      expect(confirm).toBeDisabled();
      change(/Asma, EPOC/,'excluded');
    }
    const verify=ui.getByLabelText(profile.check);
    expect(verify).not.toBeChecked();
    expect(verify).toBeEnabled();
    fireEvent.click(verify);
    if(pid==='normon-meningitis'){
      const resistant=ui.getByLabelText(/He confirmado alta resistencia/);
      if(edit==='antecedente'){
        expect(resistant).toBeDisabled();
        expect(resistant).not.toBeChecked();
        expect(ui.getByText(/Conciliar el antecedente de glucopéptidos/)).toBeVisible();
        expect(verify).toBeChecked();
        return;
      }
      expect(resistant).toBeEnabled();
      const coverage=ui.getByLabelText(/He confirmado riesgo de Listeria/);
      expect(coverage).toBeDisabled();
      change('Noridem · pauta habitual antes del ajuste (g/día)','12');
      change('Noridem · número de dosis al día','4');
      fireEvent.click(coverage);
      expect(coverage).toBeChecked();
      change('Noridem · número de dosis al día','3');
      expect(coverage).not.toBeChecked();
      fireEvent.click(coverage);
      fireEvent.click(resistant);
      expect(resistant).toBeChecked();
    }
    if(pid.startsWith('shift-')||pid==='normon-meningitis')fireEvent.click(ui.getByLabelText(/Añadir adyuvante/));
    if(branch.id==='variceal')fireEvent.click(ui.getByLabelText(/Incluir en la simulación/));
    for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    const close=ui.getByText('Vincular actuaciones revisadas');
    expect(close).toBeDisabled();
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    expect(close).toBeEnabled();
    fireEvent.click(close);
    const receipt=current.adultPlanReview!;
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    const note=structuredClone(rawNote) as ClinicalNotePayload;
    note.encounter.encounter_id=current.encounter;
    note.language='es-ES';
    note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
    const linked=(receipt.evidenceRefs??[]).map(ref=>ref.id);
    expect(linked.length).toBeGreaterThan(0);
    if(profile.extra)expect(linked).toContain('link-'+profile.extra);
    if(pid==='ppi-IV')expect(linked).not.toContain('link-516d234b76f6be');
    if(pid==='ppi-oral')expect(linked).not.toContain('link-5532f05be537e4');
    note.evidence_refs=receipt.evidenceRefs;
    Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
      source_metadata_checked:true,burned_in_identifiers_checked:true});
    Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
    const projection=candidateExportProjection(note,current,{});

    for(const doc of [current.workspaceFinal,current.discharge.report,projection.sections.medications,projection.note.discharge!.report]){
      expect(doc).toContain(profile.label);
      // El título solo no acredita que se haya transferido la técnica o su vigilancia.
      expect(doc).toContain(profile.detail);
      expect(doc).toContain(profile.check);
      if(profile.line){
        for(const value of [profile.line.name,profile.line.route,profile.line.timing,profile.line.administration,profile.line.condition]){
          if(value)expect(doc).toContain(value);
        }
      }
      if(id==='tension-pneumothorax'){
        expect(doc).toContain('lado derecho · sitio previsto Intercostal lateral · material previsto '+pleuralDevice(branch.id));
        expect(doc).not.toContain(pleuralDevice(branch.id==='open'?'catheter':'open'));
      }
      if(pid==='surgical-backup')expect(doc).not.toMatch(/pigtail|30 mL\/24 h/);
      expect(doc).toContain('propuesta parcial de simulación');
      if(id==='tension-pneumothorax'||pid==='echo-drain')expect(doc).toContain('No acredita un procedimiento realizado');
      if(pid==='normon-meningitis')expect(doc).not.toContain('Dosis y duración pendientes');
      if(pid==='normon-meningitis'){
        expect(doc).toContain('Dexametasona');
        expect(doc).toContain('Cobertura adicional de Listeria');
        expect(doc).toContain('Ampicilina Noridem');
        expect(doc).toContain('12 g/día');
        expect(doc).toContain('3 dosis al día');
        expect(doc).toContain('Cobertura adicional de neumococo resistente');
        expect(doc).toContain('OMS 2025 A.2.3');
        expect(doc).not.toContain('ampicilina 2 g IV cada 4 horas');
        expect(doc).not.toContain('15–20 mg/kg IV cada 8–12 h');
      }
      if(profile.product)expect(doc).toContain('Volumen de diluyente retenido antes de añadir KCl (mL) = 490');
      if(profile.product)expect(doc).toContain('Volumen final tras dilución (mL) = 500');
      if(pid.startsWith('ppi-')||pid==='eso-continuous'){
        expect(doc).not.toContain('40 mg oral una vez al día');
        if(pid.startsWith('ppi-'))expect(doc).not.toContain('8 mg/h');
      }
      if(branch.id==='hypo-iv')expect(doc).not.toMatch(/Sin presentación de KCl|sin pauta periférica individualizada/);
      if(branch.id==='organ-injury')expect(doc).not.toContain('Sin perfil antihipertensivo individualizado');
      if(branch.id==='variceal')expect(doc).not.toContain('Sin vasoactivo individualizado');
      if(pid==='catheter-rescue')expect(doc.match(/acodamiento, longitud y posición/g)).toHaveLength(1);
      if(pid==='open-drain')expect(doc.match(/desplazamiento, fuga, obstrucción o sangrado/g)).toHaveLength(1);
      if(pid==='echo-drain'){
        expect(doc.match(/síndrome de descompresión pericárdica/g)).toHaveLength(1);
        for(const term of ['síndrome de descompresión pericárdica','>6 puntos','<500 mL','450 mL','detener la evacuación','ecocardiografía urgente','inferior a 30 mL/24 h'])
          expect(doc).toContain(term);
      }
      if(pid.startsWith('ppi-')){
        expect(doc).toContain('primeras 72 horas');
        expect(doc).not.toContain('80 mg cada 12 h');
      }
      if(profile.product)expect(doc).toContain('detener de inmediato la perfusión de potasio');
      if(branch.id==='variceal')expect(doc).toContain('hasta 7 días');
      if(pid.startsWith('glypressin-'))expect(doc).toContain('dosis posteriores a 1 mg');
      if(pid.startsWith('shift-'))expect(doc).toContain('Salbutamol');
      if(profile.line)expect(doc).toContain(profile.line.dose);
      if(branch.id==='variceal')expect(doc).toContain('Profilaxis antibiótica · Baveno VII');
    }
    if(edit==='anafilaxia'){
      fireEvent.click(screen.getByText('Alergia a vancomicina'));
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      fireEvent.click(screen.getByText('Alergias descartadas'));
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      return;
    }
    if(edit==='abordaje'){
      change('Rama clínica',branch.id==='surgical'?'percutaneous':'surgical');
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      change('Rama clínica',branch.id);
      expect(ui.getByLabelText(/Producto, fase o técnica/)).toHaveValue('');
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      return;
    }
    if(edit==='bolo/perfusión'){
      const other=pid==='trandate-bolus'?'trandate-infusion':'trandate-bolus';
      fireEvent.change(picker,{target:{value:other}});
      expect(picker).toHaveValue(other);
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      fireEvent.change(picker,{target:{value:pid}});
      expect(ui.getByLabelText(/Asma, EPOC/)).toHaveValue('');
      expect(ui.getByLabelText(/Tras revisar FC/)).toHaveValue('');
      expect(ui.getByLabelText(profile.check)).toBeDisabled();
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      return;
    }
    if(edit==='lado'){
      fireEvent.click(ui.getByLabelText('Lado izquierdo'));
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      fireEvent.click(ui.getByLabelText('Lado derecho'));
      expect(ui.getByLabelText('Sitio anatómico previsto')).toHaveValue('');
      expect(ui.getByLabelText('Material o dispositivo previsto')).toHaveValue('');
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      return;
    }
    if(edit==='ClCr'){
      fireEvent.click(screen.getByText('Datos renales 70 '+(cl==='85'?'15':'85')));
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      fireEvent.click(screen.getByText('Datos renales 70 '+cl));
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      const reopened=screen.queryByTestId('guide-case-form');
      const fresh=reopened?within(reopened):await enter();
      expect(fresh.getByLabelText('Rama clínica')).toHaveValue('');
      return;
    }
    if(edit==='producto'&&profile.product){
      change('Producto y jurisdicción de KCl IV',profile.product==='es-60354'?'es-61371':'es-60354');
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      change('Producto y jurisdicción de KCl IV',profile.product);
      expect(ui.getByLabelText('Revisión renal del producto')).toHaveValue('');
      expect(ui.getByLabelText('Diuresis para esta presentación')).toHaveValue('');
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
      return;
    }
    if(profile.trandate){
      change(/Tras revisar FC/,'present');
      expect(ui.getByLabelText(profile.check)).not.toBeChecked();
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      change(/Tras revisar FC/,'excluded');
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
    }
    if(profile.product){
      change('Volumen de diluyente retenido antes de añadir KCl (mL)','500');
      expect(ui.getByLabelText(profile.check)).not.toBeChecked();
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      change('Volumen de diluyente retenido antes de añadir KCl (mL)','490');
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
    }
    if(pid==='normon-meningitis'){
      change('Noridem · número de dosis al día','4');
      expect(ui.getByLabelText(/He confirmado riesgo de Listeria/)).not.toBeChecked();
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
    }
    fireEvent.change(picker,{target:{value:''}});
    fireEvent.change(picker,{target:{value:pid}});
    expect(ui.getByLabelText(profile.check)).not.toBeChecked();
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
    expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
  },20000);

it.each(LANGUAGES.flatMap(({code})=>['bacterial-lp','bacterial-defer'].map(branch=>({code,branch}))))('SNC-B residual · $code $branch · alerta persistente e historia conciliada',async({code,branch})=>{
  mount('cns-infection');
  fireEvent.click(screen.getByText('Alergias descartadas'));
  fireEvent.click(screen.getByText('Datos renales 70 85'));
  let ui=await enter();
  const change=(label:string|RegExp,value:string)=>fireEvent.change(ui.getByLabelText(label),{target:{value}});
  const base=regimens(branch).find(p=>p.id==='normon-meningitis')!;
  change('Rama clínica',branch);change(/Producto, fase o técnica/,base.id);fireEvent.click(ui.getByLabelText(base.check));
  change('Alergia grave a vancomicina','yes');
  expect(ui.getByLabelText(/He conciliado la alergia grave/)).toBeDisabled();
  expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
  change('Rama clínica',branch==='bacterial-lp'?'bacterial-defer':'bacterial-lp');
  change(/Producto, fase o técnica/,base.id);
  expect(ui.getByLabelText('Alergia grave a vancomicina')).toHaveValue('yes');
  await act(async()=>{await i18n.changeLanguage(code);});
  const panel=screen.getByTestId('guide-episode');
  if(code!=='es'){
    const gate=panel.querySelector('[data-translation-status="pending"]')!;
    expect(gate).toHaveAttribute('lang',code);expect(gate).toHaveAttribute('dir',code==='ar'?'rtl':'ltr');
    const original=gate.querySelector('details')!;expect(original.open).toBe(false);
    fireEvent.click(original.querySelector('summary')!);
  }
  ui=within(screen.getByTestId('guide-case-form'));
  expect(ui.getByLabelText('Alergia grave a vancomicina')).toHaveValue('yes');
  change('Rama clínica','hsv');
  expect(ui.getByText(/Declaración de alergia grave a vancomicina conservada/)).toBeVisible();
  expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
  fireEvent.click(screen.getByText('Alergia a vancomicina'));
  ui=within(screen.getByTestId('guide-case-form'));
  change('Rama clínica',branch);change(/Producto, fase o técnica/,base.id);fireEvent.click(ui.getByLabelText(base.check));
  change('Alergia grave a vancomicina','yes');
  const receipt=ui.getByLabelText(/He conciliado la alergia grave/);expect(receipt).toBeEnabled();fireEvent.click(receipt);
  for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
  fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
  for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
  const close=ui.getByText('Vincular actuaciones revisadas');expect(close).toBeEnabled();fireEvent.click(close);
  expect(current.discharge.report).toContain('Vancomicina bloqueada');
  const note=structuredClone(rawNote) as ClinicalNotePayload;
  Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
  Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,source_metadata_checked:true,burned_in_identifiers_checked:true});
  note.encounter.encounter_id=current.encounter;note.language=documentLanguage(code);
  note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
  note.evidence_refs=current.adultPlanReview!.evidenceRefs;
  const projected=candidateExportProjection(note,current,{}).note;
  expect(JSON.stringify(projected.history.allergies)).toContain('Anafilaxia a vancomicina');
  expect(projected.history.allergy_status).not.toBe('none_known');
  fireEvent.click(screen.getByText('Alergias descartadas'));
  expect(episodePlanDocumentsCurrent(current)).toBe(false);
  expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
});

// IMP-12 · grupo 2A · shock indiferenciado y shock cardiogénico. Datos sintéticos, sin paciente.
const SHOCK_ORDER=DOSE_FIGURE;
describe('IMP-12 2A · shock · ramas de derivación sin alternativa propia',()=>{
  it.each([['undifferentiated-shock','cardiogenic'],['undifferentiated-shock','obstructive'],['cardiogenic-shock','cs-reperfusion'],
    ['cardiogenic-shock','cs-mechanical'],['cardiogenic-shock','cs-obstructive']] as const)('%s / %s · vincula la derivación, conserva el descarte y se invalida al editar',async(id,branchId)=>{
    mount(id);
    const ui=await enter();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:branchId}});
    expect(guideChoices(branchId)).toEqual([]);
    expect(screen.getByTestId('guide-case-form').querySelector('[data-guide-options]')).toBeNull();
    const discarded=otherAlternatives(id,branchId)[0]!;
    fireEvent.click(ui.getByText(/Otras alternativas valoradas/));
    fireEvent.click(within(ui.getByRole('group',{name:'No seleccionada · '+discarded.label})).getByLabelText(reviewReasons[2]));
    for(const el of ui.getAllByRole('combobox').filter(el=>el.hasAttribute('data-guide-check')))fireEvent.change(el,{target:{value:'yes'}});
    fireEvent.click(ui.getByRole('checkbox',{name:/He revisado el alcance/}));
    for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
    fireEvent.click(ui.getByText('Vincular actuaciones revisadas'));
    expect(episodePlanDocumentsCurrent(current)).toBe(true);
    const step=guideAlternatives(id).find(b=>b.id===branchId)!.steps[0]!;
    for(const doc of [current.workspaceFinal,current.discharge.report]){
      expect(doc).toContain(step[1]);
      expect(doc).toContain(discarded.label+' — '+reviewReasons[2]);
      expect(doc).toContain(pendingScope[id]);
      expect(doc).toContain('Criterios de selección confirmados');
      expect(doc).not.toMatch(SHOCK_ORDER);
    }
    fireEvent.click(screen.getByText('Modificar edad'));
    expect(episodePlanDocumentsCurrent(current)).toBe(false);
  },15000);
});
it.each(LANGUAGES.flatMap(({code})=>[['undifferentiated-shock','hypovolemic'],['undifferentiated-shock','mixed'],
  ['cardiogenic-shock','cs-hypotension'],['cardiogenic-shock','cs-low-output']].map(([id,branch])=>({code,id:id as GuideKey,branch:branch!}))))(
  'shock · $id / $branch · $code · idioma del documento, sin pauta numérica e invalidación tras edición',async({code,id,branch})=>{
  fireEvent.click(await prepareCase(id,branch));
  fireEvent.click(screen.getByText('Vincular actuaciones revisadas'));
  const original=current.workspaceFinal;
  await act(async()=>{await i18n.changeLanguage(code);});
  expect(i18n.resolvedLanguage).toBe(code);
  expect(episodePlanDocumentsCurrent(current)).toBe(true);
  expect(current.workspaceFinal).toBe(original);
  const notice=screen.getByTestId('export-notice');
  const warning=notice.querySelector('[data-translation-status="pending"]');
  if(code==='es')expect(warning).toBeNull();
  else {expect(warning).toHaveAttribute('lang',code);expect(warning).toBeVisible();}
  const note=structuredClone(rawNote) as ClinicalNotePayload;
  note.encounter.encounter_id=current.encounter;
  note.language=documentLanguage(code);
  note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
  note.evidence_refs=current.adultPlanReview!.evidenceRefs;
  Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
    source_metadata_checked:true,burned_in_identifiers_checked:true});
  Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
  const output=candidateExportProjection(note,current,{});
  const target=note.language.split('-')[0]!;
  const marker=code==='es'?'Propuesta parcial original en español [es].':'Original: ES | Translation: pending';
  for(const field of [output.sections.medications,output.note.discharge!.report,output.sections.initial_actions]){
    expect(field).toContain(marker);
    if(code!=='es'){
      expect(field).toContain('Target: '+target);
      expect(field).toContain(languageNotice[target]);
    }else expect(field).not.toContain('Translation: pending');
    expect(field).not.toMatch(SHOCK_ORDER);
  }
  for(const field of [output.sections.medications,output.note.discharge!.report])expect(field).toContain(current.adultPlanReview!.text);
  expect(current.adultPlanReview!.evidenceRefs?.every(ref=>ref.catalog==='guide')).toBe(true);
  expect(current.adultPlanReview!.evidenceRefs?.map(ref=>ref.id)).toContain(id);
  fireEvent.click(screen.getByText('Modificar edad'));
  expect(episodePlanDocumentsCurrent(current)).toBe(false);
  expect(within(notice).getByRole('alert')).toBeVisible();
  expect(()=>candidateExportProjection(structuredClone(rawNote) as ClinicalNotePayload,current,{})).toThrow(/revisión/);
},20000);

// Audit B-1: with an alternative confirmed, the exported documents carry no figure with a dose, volume or rate unit.
it.each(LANGUAGES.flatMap(({code})=>[['cs-hypotension','volume-test'],['cs-hypotension','norepinephrine'],
  ['cs-low-output','volume-test'],['cs-low-output','inotrope']].map(([branch,option])=>({code,branch:branch!,option:option!}))))(
  'shock cardiogénico · $branch · $option confirmado · $code · la exportación no proyecta cifras con unidad',async({code,branch,option})=>{
  fireEvent.click(await prepareCase('cardiogenic-shock',branch,false,option));
  fireEvent.click(screen.getByText('Vincular actuaciones revisadas'));
  expect(episodePlanDocumentsCurrent(current)).toBe(true);
  await act(async()=>{await i18n.changeLanguage(code);});
  const note=structuredClone(rawNote) as ClinicalNotePayload;
  note.encounter.encounter_id=current.encounter;
  note.language=documentLanguage(code);
  note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
  note.evidence_refs=current.adultPlanReview!.evidenceRefs;
  Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
    source_metadata_checked:true,burned_in_identifiers_checked:true});
  Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
  const output=candidateExportProjection(note,current,{});
  const exported=[current.workspaceFinal,current.discharge.report,current.plan,output.note.discharge!.report,
    ...Object.values(output.sections)].filter((x):x is string=>typeof x==='string');
  expect(current.workspaceFinal).toContain('Propuesta parcial');
  for(const text of exported){
    expect(text).not.toMatch(SHOCK_ORDER);
    expect(text).not.toMatch(/\d+\s?mL\b/);
    expect(text).not.toContain('no se proyecta como línea');
  }
  expect(JSON.stringify(output.note)).not.toMatch(/\d+\s?mL\b/);
},20000);
