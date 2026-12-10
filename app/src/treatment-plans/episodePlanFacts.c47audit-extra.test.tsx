// C47 auditoría independiente (Codex, c3932be0) · controles complementarios de las correcciones H1–H4.
// Casos SINTÉTICOS. Sin cambios de dosis ni de guardas. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import {render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {describe,expect,it} from 'vitest';
import {ClinicalNoteDraftProvider} from '../clinical-note/draft';
import {emptyState,integrate,makeDoc,upsertDoc,type IntegrationState} from '../clinical-note/integration/engine';
import EpisodeFactsPanel from './EpisodeFactsPanel';
import {contextForPlan,episodePlanFacts} from './episodePlanFacts';

const source={age:'',ageUnit:'years' as const,therapyWeight:'',allergies:'',meds:''};
const paste=(text:string)=>upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'Audit A',text}));
const edit=(state:IntegrationState,match:string,text:string)=>{
  const item=integrate(state,{quickPasteId:'paste'}).items.find(i=>i.text.includes(match))!;
  return {...state,overrides:{...state.overrides,[item.key]:{text}}};
};
const PAIR='NIHSS 5 (2026-01-01). NIHSS 10 (2026-12-10).';

describe('H1 · fecha y valor de la misma versión', () => {
  const moved=()=>{const state=paste(PAIR);return {...edit(state,'NIHSS 5','NIHSS 7 (2026-02-01).'),episodeDate:'2026-01-01'};};
  it('un valor anterior conservado en el estado local no reaparece tras mover la medición fuera de la fecha', () => {
    const e=episodePlanFacts({...source,workspaceText:PAIR,integration:moved()});
    expect(e.conflicts).toContain('nihss');
    expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
    expect(e.values.nihss).toBeUndefined();
  });
  it('la evidencia editada conserva la fecha de la edición, no la del original', () => {
    const e=episodePlanFacts({...source,workspaceText:PAIR,integration:moved()});
    expect(e.facts.nihss?.find(f=>f.value==='7')).toMatchObject({date:'2026-02-01',origin:'edit'});
    expect(e.facts.nihss?.some(f=>f.value==='7'&&f.date==='2026-01-01')).toBe(false);
  });
  it('control: una edición que mantiene la fecha del episodio sigue siendo utilizable', () => {
    const state=paste(PAIR);
    const integration={...edit(state,'NIHSS 5','NIHSS 7 (2026-01-01).'),episodeDate:'2026-01-01'};
    const e=episodePlanFacts({...source,workspaceText:PAIR,integration});
    expect(e.conflicts).not.toContain('nihss');
    expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('7');
  });
  it('una edición que elimina la fecha escrita deja la fecha sin resolver y retiene el campo', () => {
    const state=paste(PAIR);
    const integration={...edit(state,'NIHSS 5','NIHSS 7.'),episodeDate:'2026-01-01'};
    const e=episodePlanFacts({...source,workspaceText:PAIR,integration});
    expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
    expect(e.facts.nihss?.find(f=>f.value==='7')).toMatchObject({date:null,origin:'edit'});
  });
  it('la confirmación clínica previa deja de aplicarse cuando la edición cambia los hechos usados por el plan', () => {
    const text='ClCr 40 mL/min (2026-01-01). ClCr 60 mL/min (2026-01-01).';
    const base={...paste(text),episodeDate:'2026-01-01'};
    const ctx={...source,episodeId:'ep-1',sourceRevision:1,workspaceText:text};
    const before=episodePlanFacts({...ctx,integration:base});
    const state=before.reconciliation.crcl!;
    expect(state.needsReview).toBe(true);
    const receipt={field:'crcl' as const,value:'60',fingerprint:state.fingerprint,episodeId:'ep-1',sourceRevision:1};
    const confirmed=episodePlanFacts({...ctx,integration:base,reconciliationReceipts:[receipt]});
    expect(confirmed.values.crcl).toBe('60');
    const after=episodePlanFacts({...ctx,integration:edit(base,'ClCr 60','ClCr 60 mL/min (2026-02-01).'),reconciliationReceipts:[receipt]});
    expect(after.values.crcl).toBeUndefined();
    expect(contextForPlan({crcl:'60',caseText:''},after).crcl).toBe('');
  });
});

describe('Regresión E2E · documento pegado sin fecha (docDate undefined, como syncPastedSource)', () => {
  const CASE='Varón de 52 años. Analítica: creatinina 0,9 mg/dL, ClCr 95 mL/min.';
  const ui=(text:string)=>upsertDoc(emptyState(),makeDoc({id:'paste',kind:'paste',name:'Texto de esta pantalla',text,docDate:undefined}));
  it('un caso sin fechas no retiene edad ni ClCr', () => {
    const e=episodePlanFacts({...source,age:'52',workspaceText:CASE,integration:ui(CASE)});
    expect(e.conflicts).toEqual([]);
    expect([e.values.age,e.values.crcl]).toEqual(['52','95']);
  });
  it('una edición sin fecha de un caso sin fechas sigue siendo utilizable', () => {
    const state=ui(CASE);
    const e=episodePlanFacts({...source,workspaceText:CASE,integration:edit(state,'ClCr','Analítica: creatinina 0,9 mg/dL, ClCr 90 mL/min.')});
    expect(e.values.crcl).toBe('90');
    expect(e.facts.crcl?.[0]).toMatchObject({origin:'edit',date:null});
  });
});

describe('H2 · procedencia de una edición', () => {
  it('registra la edición como edición con el original como antecedente', () => {
    const state=paste(PAIR);
    const e=episodePlanFacts({...source,workspaceText:PAIR,integration:edit(state,'NIHSS 5','NIHSS 7 (2026-01-01).')});
    const fact=e.facts.nihss?.find(f=>f.value==='7');
    expect(fact).toMatchObject({origin:'edit',document:'Audit A',date:'2026-01-01'});
    expect(fact?.literal).not.toContain('NIHSS 5');
    expect(fact?.original).toContain('NIHSS 5 (2026-01-01)');
    expect(e.facts.nihss?.find(f=>f.value==='10')?.origin).toBeUndefined();
  });
  it('la UI de hechos del episodio muestra la edición y su original', () => {
    const state=paste(PAIR);
    const e=episodePlanFacts({...source,workspaceText:PAIR,integration:edit(state,'NIHSS 5','NIHSS 7 (2026-01-01).')});
    render(<MemoryRouter><ClinicalNoteDraftProvider><EpisodeFactsPanel episode={e}/></ClinicalNoteDraftProvider></MemoryRouter>);
    expect(screen.getByText(/edición del usuario \(original: NIHSS 5 \(2026-01-01\)\.?\)/)).toBeTruthy();
  });
});

describe('H3 · asociación valor-fecha dentro de un fragmento', () => {
  it('una asociación no resoluble conserva la evidencia sin fecha y bloquea su uso', () => {
    const text='NIHSS 5 y NIHSS 10, el 2026-01-01 y el 2026-12-10.';
    const e=episodePlanFacts({...source,workspaceText:text,integration:paste(text)});
    expect(e.facts.nihss?.map(f=>({value:f.value,date:f.date}))).toEqual([{value:'5',date:null},{value:'10',date:null}]);
    expect(e.conflicts).toContain('nihss');
    expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
  });
  it('cada medición conserva solo la hora escrita junto a su fecha (R3 en fragmento con varias fechas)', () => {
    const text='NIHSS 5 (2026-01-01 08:15) / NIHSS 10 (2026-12-10).';
    const e=episodePlanFacts({...source,workspaceText:text,integration:paste(text)});
    expect(e.facts.nihss?.map(({value,date,time})=>({value,date,time}))).toEqual([
      {value:'5',date:'2026-01-01',time:'08:15'},{value:'10',date:'2026-12-10',time:null}]);
  });
  it('con fecha de episodio, el fragmento con varias fechas sigue retenido', () => {
    const text='NIHSS 5 (2026-01-01) / NIHSS 10 (2026-12-10).';
    const e=episodePlanFacts({...source,workspaceText:text,integration:{...paste(text),episodeDate:'2026-01-01'}});
    expect(contextForPlan({nihss:'5',caseText:''},e).nihss).toBe('');
  });
});

describe('H4 · edades contradictorias', () => {
  it('conserva ambas edades con fecha, literal y documento y mantiene la edad retenida', () => {
    const text='Varón de 52 años (2026-01-01) / varón de 60 años (2026-12-10).';
    const e=episodePlanFacts({...source,workspaceText:text,integration:paste(text)});
    expect(e.facts.age?.map(({value,date,document})=>({value,date,document}))).toEqual([
      {value:'52',date:'2026-01-01',document:'Audit A'},{value:'60',date:'2026-12-10',document:'Audit A'}]);
    expect(e.facts.age?.every(f=>f.literal.includes('52 años')&&f.literal.includes('60 años'))).toBe(true);
    expect(e.values.age).toBeUndefined();
    const merged=contextForPlan({age:'52',scope:'standard',weight:'78',caseText:''},e);
    expect([merged.age,merged.scope,merged.weight]).toEqual(['','','']);
  });
});
