import {render,screen,fireEvent,cleanup,within} from '@testing-library/react';
import {describe,it,expect,afterEach,beforeEach} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {ClinicalNoteDraftProvider,useClinicalNoteDraft} from '../clinical-note/draft';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import {guideKeys,type GuideKey} from '../clinical-guides/guidePlanKeys';
import {guideBranches} from './guideCase';
import titles from '../clinical-guides/titles.json';
import i18n from '../i18n';

function Episode(){
  const {draft,setDraft}=useClinicalNoteDraft();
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
