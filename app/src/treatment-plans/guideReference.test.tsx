import {describe,it,expect,afterEach,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {cleanup,render,screen,fireEvent,within,waitFor} from '@testing-library/react';
import {guideKeys,guideReference} from './guideReference';
import type {GuideKey} from '../clinical-guides/guidePlanKeys';
import {planDocumentText} from './planDocument';
import {guideAlternatives} from './guideCase';
import {getProcedureSheet} from '../clinical-guides/procedureSheets';
import {translationCatalogReady} from '../clinical-guides/guideLanguage';
import GuidePlans from './GuidePlans';
import i18n from '../i18n';
import titles from '../clinical-guides/titles.json';
import paths from './guideReferencePaths';

const clear={blocking:false,conflicts:[],needsReview:[]};
// Explicit per key (audit m-4), never derived from the catalogue: the six earlier guides keep their drafts,
// the four later guides (two shock, SAH, major trauma haemorrhage) have no translation file and stay pending
// with the notice and the voluntary original.
// 28/12/2026 (HK-01 a HK-13): el potasio pasa a borrador parcial porque sus dos líneas de perfil español
// todavía no están traducidas; el motivo se declara, no se oculta.
const expectedReason:Record<GuideKey,'draft'|'draft_partial'|'no_translation'>={
  'potassium-emergencies':'draft_partial','hypertensive-emergencies':'draft','cns-infection':'draft','upper-gi-bleeding':'draft',
  'cardiac-tamponade-pericardial-emergency':'draft','tension-pneumothorax':'draft',
  'undifferentiated-shock':'no_translation','cardiogenic-shock':'no_translation',
  'headache-sah':'no_translation','trauma-major-hemorrhage':'no_translation',
  'adult-arrhythmias':'no_translation','adrenal-crisis':'no_translation',
  'acute-coronary-syndrome':'no_translation','adult-cardiac-arrest':'no_translation',
};
afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});
describe('IMP-12 · consulta inicial sin prescripción',()=>{
  it.each(['hypertensive-emergencies','cns-infection'] as const)('J1 · jurisdicción explícita para %s',async id=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested={id}/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelector('[data-product-references]')).toBeNull();
    expect(ref).toHaveTextContent(/no sustituy[e]+ la ficha del país/i);
  });
  it('R1 · el soporte de ambas alternativas no impone una solución concreta',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cardiac-tamponade-pericardial-emergency"/></MemoryRouter>);
    const support=document.querySelectorAll('[data-option-ref="volume"]');
    expect(support).toHaveLength(2);
    for(const item of support){
      expect(item).toHaveTextContent('Cristaloide isotónico · 250 mL');
      expect(item).not.toHaveTextContent('Cloruro sódico');
    }
  });
  it('R2–R4 · ámbito de la cita y guardas sin país',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cns-infection"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelector('[data-product-references]')).toBeNull();
    const comparison=ref.querySelector('[data-cns-comparison]');
    expect(comparison).toHaveTextContent('ampicilina 2 g IV cada 4 horas');
    expect(comparison).toHaveTextContent('15–20 mg/kg IV cada 8–12 h');
    expect(comparison).toHaveTextContent('ClCr 20–49 mL/min');
    expect(comparison?.querySelector('input,select,button')).toBeNull();
    const mrsa=comparison?.querySelector('[data-cns-mrsa]');
    expect(mrsa).toHaveTextContent('no retirar la vancomicina hasta conocer la sensibilidad a meticilina');
    expect(mrsa).toHaveTextContent('Sin pauta individual');
    expect(mrsa?.querySelectorAll('a')).toHaveLength(4);
    expect(ref.querySelector('[data-option-ref="renal"]')).toHaveTextContent('España · AEMPS');
    for(const id of ['bacterial-lp','bacterial-defer']){
      const branch=ref.querySelector('[data-alternative="'+id+'"]');
      expect(branch).toHaveTextContent('OMS 2025, B.2.2');
      expect(branch).toHaveTextContent('betalactámicos');
      expect(branch).toHaveTextContent('OMS 2025, sección C');
      expect(branch).toHaveTextContent('edad >60 años, embarazo, tratamiento inmunosupresor');
      expect(branch).toHaveTextContent('trastorno por consumo de alcohol');
      expect(branch).toHaveTextContent('evitar esta clase');
      expect(branch).toHaveTextContent('alternativa activa frente a Listeria, sin inferirla');
      expect(branch).toHaveTextContent('solo si el paciente puede recibir betalactámicos, añadir ampicilina o amoxicilina IV a la pauta empírica inicial');
      expect(branch).toHaveTextContent('recomendación fuerte, certeza muy baja');
      expect(branch).toHaveTextContent('la aplicación no la selecciona');
      expect(branch).not.toHaveTextContent(/asegurar cobertura adicional|Considerar cobertura adicional de Listeria/);
      // D-SNC authorizes the separate Spanish product profile only, not the WHO algorithm.
      expect(branch).toHaveTextContent('la propuesta individual de Noridem queda retenida');
      expect(branch).toHaveTextContent('En simulación se aplica también el límite de 1 g cada 8 h a todo este tramo');
      const general=branch!.cloneNode(true) as HTMLElement;
      const manual=general.querySelector('[data-profile-ref="listeria"]')!;
      expect(manual).toHaveTextContent('consulta sin selección');
      expect(manual).toHaveTextContent('Ampicilina Noridem');
      expect(manual).toHaveTextContent('8–16 g/día IV en 3–4 dosis');
      expect(manual).not.toHaveTextContent(/cada 4 h/i);
      manual.remove();
      expect(general).not.toHaveTextContent(/\d+\s*(mg|g)\b.*ampicilina|ampicilina[^.]*\d+\s*(mg|g)\b/i);
      expect(branch).toHaveTextContent('4 semanas siguientes al alta');
      expect(branch).toHaveTextContent('cita con lugar y hora antes de salir del centro');
      expect(branch).toHaveTextContent('Si el cribado formal previo al alta fue normal, repetir');
      expect(branch).toHaveTextContent('rehabilitación auditiva o a valoración de implante coclear');
      expect(branch).toHaveTextContent('sin retrasar la evaluación ni el tratamiento agudo');
    }
    expect(ref.querySelector('[data-alternative="hsv"]')).not.toHaveTextContent(/auditivas|audiológica|implante coclear|cita con lugar y hora|4 semanas siguientes al alta|Listeria/);
  });
  it.each([
    ['potassium-emergencies','hypo-oral','40–96 mEq/día','ClCr <30 mL/min','oliguria <500 mL/día'],
    ['hypertensive-emergencies','organ-injury','PAS <120 mmHg','FC <60 lpm','PAS <140 mmHg','Evitar nitroprusiato','AEMPS 55332','verapamilo IV concomitante o en las 48 h previas','DailyMed · Brevibloc','nitroglicerina DailyMed'],
    ['upper-gi-bleeding','peptic','40–80 mg cada 12 h durante 72 h','máximo de ficha 20 mg','4 mg/h durante 71,5 h'],
  ] as const)('%s · comparadores sin episodio',async(id,branch,...terms)=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested={id}/></MemoryRouter>);
    const card=screen.getByTestId('reference-plan-document').querySelector('[data-alternative="'+branch+'"]');
    for(const term of terms)expect(card).toHaveTextContent(term);
  });
  it('C1 · distingue las dos contraindicaciones de la ficha 62637',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cns-infection"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const selector=within(ref).queryByLabelText('País de la ficha');
    if(selector)fireEvent.change(selector,{target:{value:'ES'}});
    const card=ref.querySelector('[data-product-references] article');
    expect(card?.querySelector('strong')?.parentElement).toHaveTextContent('lidocaína');
    expect(card).toHaveTextContent(/Contraindicaciones.*cualquier.*cefalosporina.*grave.*betalactámico/i);
  });
  it('H1 · núcleo y discrepancia de producto visibles e imprimibles',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="hypertensive-emergencies"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.textContent).toMatch(/40–80 mg/);
    expect(ref.textContent).toMatch(/no combinar/i);
  });
  it('H2 · nombres de fármacos localizados',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="hypertensive-emergencies"/></MemoryRouter>);
    expect(screen.getByRole('option',{name:'Nicardipino'})).toHaveValue('nicardipine');
  });
  it.each(guideKeys)('conserva ambas alternativas sin elegir ni generar una orden en %s',key=>{
    const doc=guideReference(key);
    expect(doc.mode).toBe('REFERENCIA');
    expect(doc.decisions.map(d=>d.detail)).toEqual(paths[key].es.slice(1));
    expect(doc.treatments).toEqual([]);
    expect(doc.sources.some(s=>s.url===paths[key].reference)).toBe(true);
    expect(doc.monitoring.length*doc.destination.length*doc.precautions.length).toBeGreaterThan(0);
    expect(planDocumentText(doc)).not.toContain('PLAN CLÍNICO COMPLETO');
    expect(planDocumentText(doc)).toContain('runtime_allowed=false');
    expect(guideReference(key,Date.UTC(2100,1)).pending.join(' ')).toContain('vencida');
  });
  it.each(guideKeys)('consulta todos los recorridos de %s sin caso ni casillas confirmadas',async id=>{
    await translationCatalogReady;
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested={id}/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(guideAlternatives(id).length);
    for(const b of guideAlternatives(id)){
      const branch=ref.querySelector('[data-alternative="'+b.id+'"]')!;
      if(b.id==='variceal'){
        expect(branch).toHaveTextContent('Si se confirma GOV2 o IGV1');
        expect(branch).toHaveTextContent('TIPS de rescate');
      }
      if(b.id.startsWith('bacterial-'))expect(branch).toHaveTextContent('El control auditivo no sustituye la revisión general de secuelas');
      for(const text of [b.label,b.initial,b.monitor,b.destination,b.warning,...b.steps.map(s=>s[1])])
        expect(branch).toHaveTextContent(text);
    }
    expect(ref).not.toHaveTextContent('Fuente pendiente de verificación');
    expect(screen.getByTestId('guide-locale-treatment')).toHaveAttribute('data-reason',expectedReason[id]);
    if(id==='potassium-emergencies')expect(ref.querySelectorAll('[data-step]')).toHaveLength(12);
    if(id==='cns-infection'){
      expect(ref.querySelector('[data-focus="cns"]')).toHaveTextContent('Ceftriaxona');
      expect(ref.querySelector('[data-focus="lung"]')).toBeNull();
      fireEvent.change(within(ref).getByLabelText('País de la ficha'),{target:{value:'ES'}});
      const products=ref.querySelector('[data-product-references]');
      expect(products).toHaveTextContent('al menos 50 kg');
      expect(products).toHaveTextContent('volumen total de 50 mL');
      expect(products).toHaveTextContent('14–21 días');
      expect(products).toHaveTextContent('10 días');
      expect(products).toHaveTextContent('No se ha fijado una duración automática');
      expect(products?.querySelectorAll('a[href^="https://"]')).toHaveLength(3);
    }
    if(id==='hypertensive-emergencies'){
      expect(ref).toHaveTextContent('Referencia informativa de antihipertensivos IV');
      fireEvent.change(within(ref).getByLabelText('Fármaco de referencia'),{target:{value:'labetalol'}});
      const country=within(ref).getByLabelText('País de la ficha');
      fireEvent.change(country,{target:{value:'PT'}});
      expect(ref.querySelector('[data-product-references]')).toBeNull();
      fireEvent.change(country,{target:{value:'ES'}});
      expect(ref.querySelector('[data-product-references]')).toHaveTextContent('No sumar las dos pautas');
      expect(ref.querySelector('[data-product-references]')).toHaveTextContent('200 mg');
      fireEvent.change(country,{target:{value:''}});
      expect(ref.querySelector('[data-product-references]')).toBeNull();
    }
    expect(ref.querySelector('[data-product-references] input')).toBeNull();
    const codes=id==='tension-pneumothorax'?['PROC-THX-001','PROC-THX-002','PROC-THX-003']:
      id==='cns-infection'?['PROC-NEURO-001']:id==='cardiac-tamponade-pericardial-emergency'?['PROC-CV-006']:[];
    for(const code of codes){
      const sheet=getProcedureSheet(code)!;
      const el=ref.querySelector('[data-guide-procedure="'+code+'"]')!;
      for(const label of ['Indicaciones','Contraindicaciones/precauciones','Material','STOP','Técnica paso a paso','Complicaciones','Confirmación','Fuentes'])
        expect(el.textContent).toContain(sheet.provenance.sections[label]);
    }
  });
  it('no arrastra decisiones al cambiar de guía ni de episodio y limita la impresión a la referencia',async()=>{
    await i18n.changeLanguage('es');
    const view=(version:number)=><MemoryRouter><GuidePlans key={version} episode={{...clear,blocking:true}}/></MemoryRouter>;
    const {rerender}=render(view(1));
    expect(guideKeys).toHaveLength(14);
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    for(const id of guideKeys){
      fireEvent.click(screen.getByRole('button',{name:titles[id][0]!}));
      const sheet=document.querySelector('[data-quick-reference="'+id+'"]');
      expect(sheet).toContainElement(screen.getByTestId('reference-plan-document'));
      expect(sheet).not.toHaveTextContent('Hay datos pendientes o contradictorios');
      const ref=within(screen.getByTestId('reference-plan-document'));
      expect(ref.getByText(paths[id].es[1]!,{exact:false})).toBeVisible();
      expect(screen.getByText(/Hay datos pendientes o contradictorios/)).toBeVisible();
      expect(document.querySelector('[data-plan-document="PLAN_INDIVIDUAL"]')).toBeNull();
    }
    // The print check below targets this guide, no longer the last key of the registry.
    fireEvent.click(screen.getByRole('button',{name:titles['tension-pneumothorax'][0]!}));
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    expect(document.querySelector('[data-print-document]')).toHaveTextContent(paths['tension-pneumothorax'].es[1]!);
    const printRoot=document.querySelector('[data-print-document]')!;
    expect(printRoot.querySelectorAll('[data-guide-procedure]')).toHaveLength(3);
    const digital=printRoot.querySelector('[data-guide-procedure="PROC-THX-002"]')!;
    expect(digital).toHaveTextContent('YELLOW');
    expect(digital).toHaveTextContent(getProcedureSheet('PROC-THX-002')!.provenance.sections['Técnica paso a paso']!);
    expect(printRoot).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(printRoot.querySelector('[data-guide-check]')).toBeNull();
    fireEvent(window,new Event('afterprint'));
    rerender(view(2));
    expect(screen.queryByTestId('reference-plan-document')).toBeNull();
  });
  it('exige abrir expresamente el original fuera de español',async()=>{
    await i18n.changeLanguage('pt');
    render(<MemoryRouter><GuidePlans episode={clear}/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{name:titles['tension-pneumothorax'][1]!}));
    expect(screen.getByTestId('reference-plan-document')).not.toBeVisible();
    await i18n.changeLanguage('es');
  });
});
