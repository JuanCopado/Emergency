import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {describe,it,expect,afterEach,beforeEach} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {guideKeys,type GuideKey} from '../clinical-guides/guidePlanKeys';
import {guideBranches} from './guideCase';
import titles from '../clinical-guides/titles.json';
import i18n from '../i18n';
import rawNote from '../test/fixtures/candidate-export-note.json';
import type {ClinicalNotePayload} from '../clinical-note/types';
import type {Draft} from '../clinical-note/draft';
import {candidateExportProjection} from './candidatePlanExport';
import {episodePlanDocumentsCurrent} from './episodePlanDocuments';

let current:Draft;

function Episode(){
  const {draft,setDraft}=useClinicalNoteDraft();
  current=draft;
  return <>
    <button onClick={()=>setDraft(d=>({...d,workspaceText:'Caso ficticio de evaluación.',age:'48',ageUnit:'years'}))}>Cargar simulación</button>
    <button onClick={()=>setDraft(d=>({...d,age:'16'}))}>Modificar edad</button>
    <output data-testid="note">{draft.workspaceFinal}</output>
    <output data-testid="report">{draft.discharge.report}</output>
    <output data-testid="plan">{draft.plan}</output>
    <output data-testid="refs">{JSON.stringify(draft.adultPlanReview?.evidenceRefs)}</output>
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
beforeEach(async()=>{await i18n.changeLanguage('es');});
afterEach(cleanup);
describe('IMP-12 · circuito sintético',()=>{
  it.each(guideKeys)('accede a %s desde guía, exige revisión y retira al editar el episodio',async id=>{
    mount(id);
    const ui=await enter();
    const branch=guideBranches(id)[0]!;
    const close=ui.getByText('Vincular actuaciones revisadas');
    expect(close).toBeDisabled();
    fireEvent.change(ui.getByLabelText('Rama clínica'),{target:{value:branch.id}});
    const checkboxes=ui.getAllByRole('combobox').slice(1);
    expect(checkboxes.length).toBe(branch.checks.length);
    for(const el of checkboxes)fireEvent.change(el,{target:{value:'yes'}});
    fireEvent.click(ui.getByRole('checkbox'));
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
  it.each(guideKeys.flatMap(id=>guideBranches(id).map(branch=>({id,branch}))))(
    '$id / $branch.id · revisión, privacidad y coherencia del documento exportable',async({id,branch})=>{
      mount(id);
      const ui=await enter();
      const select=ui.getByLabelText('Rama clínica');
      const k=branch.id==='hypo-oral'?'3,2':branch.id==='hypo-iv'?'2,4':'6,8';
      if(id==='potassium-emergencies'){
        fireEvent.change(ui.getByLabelText('Potasio medido'),{target:{value:k}});
        fireEvent.click(ui.getByLabelText('mmol/L'));
      }
      fireEvent.change(select,{target:{value:branch.id}});
      for(const el of ui.getAllByRole('combobox').slice(1))fireEvent.change(el,{target:{value:'yes'}});
      fireEvent.click(ui.getByRole('checkbox'));
      for(const el of ui.getAllByText('Revisar actuación'))fireEvent.click(el);
      fireEvent.click(ui.getByText('Vincular actuaciones revisadas'));
      expect(episodePlanDocumentsCurrent(current)).toBe(true);
      const receipt=current.adultPlanReview!;
      const note=structuredClone(rawNote) as ClinicalNotePayload;
      note.language='es-ES';
      note.discharge={report:current.discharge.report,instructions:'',treatment:'',follow_up:'',warning_signs:''};
      note.evidence_refs=receipt.evidenceRefs;
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/privacidad/);
      Object.assign(note.privacy,{direct_identifiers_removed:true,free_text_screened:true,
        source_metadata_checked:true,burned_in_identifiers_checked:true});
      Object.assign(note.clinician_validation,{reviewed:true,reviewer_role:'treating_clinician'});
      const projection=candidateExportProjection(note,current,{});
      expect(projection.sections.medications).toContain(receipt.text);
      expect(projection.note.discharge!.report).toContain(receipt.text);
      expect(projection.note.evidence_refs?.length).toBeGreaterThan(0);
      expect(projection.note.evidence_refs?.every(ref=>ref.catalog==='guide')).toBe(true);
      expect(receipt.text).not.toContain('Fuente sin referencia');
      expect(receipt.text).toContain(branch.label);
      expect(receipt.text).not.toMatch(/Trandate|Normon|Hikma|mg\/kg|mg\/mL|14–21 días/u);
      if(id==='potassium-emergencies'){
        expect(receipt.text).toContain(k+' mmol/L');
        for(const value of ['4,3',k])fireEvent.change(ui.getByLabelText('Potasio medido'),{target:{value}});
        expect(episodePlanDocumentsCurrent(current)).toBe(false);
        expect(ui.getByRole('checkbox')).not.toBeChecked();
        expect(ui.getByText('Vincular actuaciones revisadas')).toBeDisabled();
      }
      fireEvent.change(select,{target:{value:''}});
      fireEvent.change(select,{target:{value:branch.id}});
      expect(episodePlanDocumentsCurrent(current)).toBe(false);
      expect(current.workspaceFinal).not.toContain(receipt.text);
      expect(()=>candidateExportProjection(note,current,{})).toThrow(/revisión/);
    },15000);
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
