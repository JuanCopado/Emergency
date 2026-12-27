// Incremento 2: documento clínico común (referencia sin datos e individual), impresión A4 con el mismo contenido.
import {describe,it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,act,cleanup} from '@testing-library/react';
import {frequentCatalog} from '../treatment-plans/frequentCatalog';
import {planDescriptor,referenceDocument,projectIndividual,planDocumentText,PLAN_DOCUMENT_STATUS,type PlanFamily} from '../treatment-plans/planDocument';
import ReferencePlanDocument from '../treatment-plans/PlanDocumentView';
import i18n from '../i18n';
import {emptyFourContext,verifiedFourPlan,type FourContext} from '../treatment-plans/verifiedFourPlan';

const all:[PlanFamily,string][]=[...frequentCatalog.map(d=>['frequent',d.key] as [PlanFamily,string]),['acute','sepsis-shock'],['acute','edema-agudo-pulmon'],
  ['four','embolia-pulmonar'],['four','neumonia-grave'],['four','bradicardia'],['four','ictus-isquemico']];
const snap=(p:ReturnType<typeof verifiedFourPlan>)=>({lines:p.lines,actions:p.actions,blocks:p.blocks,missing:p.missing,initial:p.initial,monitoring:p.monitoring,destination:p.destination,warnings:p.warnings,sourceIds:p.sourceIds});
const caseBase:FourContext={...emptyFourContext,caseText:'CASO SINTÉTICO DOC-01',weight:'80',crcl:'80',sbp:'78',spo2:'88',allergy:'none',scope:'standard',respiratoryRisk:'no',
  contextReviewed:true,preparationVerified:true,bleeding:'no',recentAnticoagulant:'no',hit:'no',riskReviewed:true,lyticClear:true,branch:'shock',option:'alteplase'};

afterEach(()=>{cleanup();document.body.classList.remove('print-plan-document');vi.restoreAllMocks();});

describe('documento de referencia · sin formulario ni datos del caso',()=>{
  it.each(all)('%s/%s: algoritmo, fuentes, versión y aviso BORRADOR sin datos de paciente',(family,key)=>{
    const d=referenceDocument(planDescriptor(family,key,key));
    expect(d.mode).toBe('REFERENCIA');
    expect(d.decisions.length+d.algorithm.length).toBeGreaterThan(0);
    expect(d.sources.length).toBeGreaterThan(0);
    expect(d.banner[0]).toContain('BORRADOR NO VALIDADO');
    expect(d.banner).toContain(PLAN_DOCUMENT_STATUS);
    expect(d.provenance[0]?.value).toContain('Ninguno');
    expect(d.treatments.every(t=>t.group==='REFERENCIA'&&t.reasons.length===0)).toBe(true);
    expect(planDocumentText(d)).not.toMatch(/CASO SINTÉTICO|Declarado previo/);
    expect(d.gaps.length).toBeGreaterThan(0);
  });
  it('TEP: todas las ramas recorridas; la alteplasa aparece como referencia y lo no generable se declara',()=>{
    const d=referenceDocument(planDescriptor('four','embolia-pulmonar','TEP'));
    expect(d.treatments.map(t=>t.id)).toEqual(expect.arrayContaining(['apixaban','rivaroxaban','enoxaparin','ufh','pe-alteplase']));
    expect(d.treatments.find(t=>t.id==='pe-alteplase')?.regimen?.dose).toBe('Peso pendiente');
    expect(d.gaps.join(' ')).toContain('Fondaparinux');
    expect(d.decisions[0]?.branches).toEqual(['Todas las ramas']);
  });
  it('bradicardia: la atropina no generable sin dosis previa declarada queda como limitación, no inventada',()=>{
    const d=referenceDocument(planDescriptor('four','bradicardia','Bradicardia'));
    expect(d.treatments.some(t=>t.id==='atropine')).toBe(false);
    expect(d.gaps.join(' ')).toMatch(/puente: none: la pauta depende de datos del caso/);
  });
});

describe('plan individual · solo la pauta aplicable llega al documento',()=>{
  it('TEP shock + hemorragia + anticoagulación reciente + alteplasa: EXCLUIDO, sin dosis y con motivo',()=>{
    const p=verifiedFourPlan('embolia-pulmonar',{...caseBase,bleeding:'yes',recentAnticoagulant:'yes'});
    const d=projectIndividual(planDescriptor('four','embolia-pulmonar','TEP'),snap(p),[{label:'Datos del caso',value:'sintéticos'}]);
    const t=d.treatments.find(x=>x.id==='pe-alteplase')!;
    expect(t.group).toBe('EXCLUIDO');expect(t.regimen).toBeNull();expect(t.reasons.join(' ')).toContain('CONTRAINDICADAS');
    const text=planDocumentText(d);expect(text).not.toMatch(/mg TOTALES/);expect(text).toContain('EXCLUIDO · Alteplasa');
    expect(d.pending.length).toBeGreaterThan(0);
  });
  it('control elegible: la alteplasa aplicable conserva dosis, vía y preparación',()=>{
    const d=projectIndividual(planDescriptor('four','embolia-pulmonar','TEP'),snap(verifiedFourPlan('embolia-pulmonar',caseBase)));
    expect(d.treatments.find(x=>x.id==='pe-alteplase')?.regimen?.dose).toContain('100 mg TOTALES');
  });
  it('bradicardia con bloqueo avanzado: atropina EXCLUIDA sin dosis',()=>{
    const p=verifiedFourPlan('bradicardia',{...caseBase,branch:'unstable',framework:'aha',advancedBlock:'yes',denervated:'no',asystoleRisk:'no',bradyCause:'unknown',secondary:'none',option:''});
    const d=projectIndividual(planDescriptor('four','bradicardia','Bradicardia'),snap(p));
    const t=d.treatments.find(x=>x.id==='atropine')!;expect(t.group).toBe('EXCLUIDO');expect(t.regimen).toBeNull();
    expect(planDocumentText(d)).not.toContain('1 mg (1000 microgramos)');
  });
});

describe('vista e impresión A4',()=>{
  it('se muestra al abrir el cuadro, sin datos; imprimir usa el mismo contenido que la vista',()=>{
    const printSpy=vi.spyOn(window,'print').mockImplementation(()=>{});
    vi.useFakeTimers();
    render(<ReferencePlanDocument family="four" planKey="embolia-pulmonar" title="Embolia pulmonar"/>);
    expect(screen.getByTestId('reference-plan-document').textContent).toContain('BORRADOR NO VALIDADO');
    const screenDoc=document.querySelector('[data-reference-details] [data-plan-document]')!;
    fireEvent.click(screen.getByText('Imprimir / guardar PDF (A4)'));
    act(()=>{vi.runAllTimers();});
    vi.useRealTimers();
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('print-plan-document')).toBe(true);
    const printed=document.querySelector('.plan-print-root [data-plan-document]')!;
    expect(printed.closest('.plan-print-root')?.parentElement).toBe(document.body);
    expect(printed.textContent).toBe(screenDoc.textContent);
    expect(document.querySelector('.plan-print-root thead [data-print-running-notice]')?.textContent).toContain('BORRADOR NO VALIDADO · DOCUMENTO DE REFERENCIA · no ejecutable');
    expect(document.querySelector('.plan-print-root [data-translation-status]')).toBeNull();
    act(()=>{window.dispatchEvent(new Event('afterprint'));});
    expect(document.body.classList.contains('print-plan-document')).toBe(false);
    expect(document.querySelector('.plan-print-root')).toBeNull();
  });
});

describe('idioma del documento',()=>{
  it('en español no hay aviso; en otro idioma se declara TRADUCCIÓN CLÍNICA PENDIENTE y el original queda marcado lang=es',async()=>{
    await act(async()=>{await i18n.changeLanguage('es');});
    render(<ReferencePlanDocument family="frequent" planKey="asma-adulto"/>);
    expect(document.querySelector('[data-translation-status="pending"]')).toBeNull();
    cleanup();
    await act(async()=>{await i18n.changeLanguage('en');});
    render(<ReferencePlanDocument family="frequent" planKey="asma-adulto"/>);
    expect(document.querySelector('[data-translation-status="pending"]')?.textContent).toContain('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(document.querySelector('[data-plan-document]')?.getAttribute('lang')).toBe('es');
    // Printing outside Spanish is an explicit choice of the original, labelled in the body and on every page.
    const printSpy=vi.spyOn(window,'print').mockImplementation(()=>{});
    vi.useFakeTimers();
    fireEvent.click(screen.getByText(/Imprimir el original en español, sin traducir/));
    act(()=>{vi.runAllTimers();});
    vi.useRealTimers();
    expect(printSpy).toHaveBeenCalledTimes(1);
    const root=document.querySelector('.plan-print-root')!;
    expect(root.querySelector('[data-translation-status="pending"]')?.textContent).toContain('no es una traducción verificada');
    expect(root.querySelector('thead [data-print-running-notice]')?.textContent).toContain('UNTRANSLATED SPANISH ORIGINAL');
    act(()=>{window.dispatchEvent(new Event('afterprint'));});
    printSpy.mockRestore();
    await act(async()=>{await i18n.changeLanguage('es');});
  });
});
