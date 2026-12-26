import {describe,it,expect,afterEach,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {guideAlternatives} from './guideCase';
import {guideBranches} from './guideCase';
import {guideChoices} from './guideInterventions';
import GuidePlans from './GuidePlans';
import i18n from '../i18n';
import paths from '../clinical-guides/decisionPaths.json';

// IMP-12 2B · HSA y hemorragia mayor traumática: guía siempre visible, bloques regulatorios plegados.
const clear={blocking:false,conflicts:[],needsReview:[]};
const KEYS=['headache-sah','trauma-major-hemorrhage'] as const;
const BRANCH_COUNT={'headache-sah':8,'trauma-major-hemorrhage':6} as const;
const optionsCount=(key:typeof KEYS[number])=>guideBranches(key).reduce((n,b)=>n+guideChoices(b.id).length,0);
// Detector de velocidad IV de nimodipino (mismo patrón que traumaSahPlans.test.ts).
const RATE_FIGURE_SOURCE=String.raw`\d+(?:[.,]\d+)?\s*(?:ml|mg|µg|μg|mcg|ug|microgramos?)\s*(?:\/\s*kg\s*|por\s+kg\s*)?(?:\/\s*|por\s+)(?:h|horas?|min|minutos?)\b`;
const NIMODIPINE_RATE=new RegExp(
  String.raw`(?:nimodipino[^.;\n]{0,160}`+RATE_FIGURE_SOURCE+String.raw`|`+RATE_FIGURE_SOURCE+String.raw`[^.;\n]{0,160}nimodipino)`,'i');

afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});

describe('IMP-12 2B · HSA · consulta de referencia sin formulario',()=>{
  it('HSA · guía visible, ocho alternativas, sin controles y sin mezclar migraña',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="headache-sah"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(guideAlternatives('headache-sah').length);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(8);
    for(const id of ['sah-acute-hydrocephalus','sah-space-occupying-hematoma']){
      const urgent=ref.querySelector(`[data-alternative="${id}"]`)!;
      expect(urgent).toBeVisible();
      expect(urgent).toHaveTextContent('Avisar con urgencia a neurocirugía');
      expect(urgent).toHaveTextContent('No usar drenaje lumbar ni punción lumbar con hidrocefalia obstructiva, edema cerebral importante o hematoma con efecto masa');
    }
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'})).toBeVisible();
    const branch=ref.querySelector('[data-alternative="sah-confirmed-nimodipine"]')!;
    expect(branch).toBeVisible();
    expect(branch).toHaveTextContent('No se define una velocidad de perfusión intravenosa de nimodipino');
    expect(branch).toHaveTextContent('preferiblemente dentro de las 24 horas (<24 h) desde el inicio verificado de los síntomas');
    expect(ref.querySelectorAll('[data-option-ref]')).toHaveLength(optionsCount('headache-sah'));
    for(const option of ref.querySelectorAll('[data-option-ref]')){
      expect(option).toHaveTextContent('referencia sin seleccionar');
      expect(option).toHaveTextContent('Criterio por confirmar');
    }
    const text=ref.textContent??'';
    expect(text).not.toMatch(/migra[ñn]a|tript[áa]n|sumatript[áa]n/i);
    expect(text).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(text).not.toMatch(NIMODIPINE_RATE);
    expect(text).not.toMatch(/YELLOW|GREEN/);
    expect(text).not.toMatch(/PLAN CLÍNICO COMPLETO/);
  });

  it('HSA · bloques regulatorios plegados por defecto y nimodipino por jurisdicción dentro',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="headache-sah"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const details=ref.querySelector('details[data-regulatory-block="headache-sah"]') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('summary')).toHaveTextContent('Bloques regulatorios');
    expect(details).toHaveTextContent('Nimotop 0.2 mg/mL');
    expect(details).toHaveTextContent('Nimodipino Altan 0.2 mg/mL');
    expect(details).toHaveTextContent('Modina 0.2 mg/mL');
    expect(details).toHaveTextContent('CIMA 67042');
    expect(details).toHaveTextContent('No se define una velocidad de perfusión intravenosa de nimodipino');
    expect(details).toHaveTextContent('MEDICAMENTO ANULADO');
    expect(details).toHaveTextContent('Não comercializado');
    // La guía clínica no depende de abrir el bloque regulatorio.
    const clinical=ref.querySelector('[data-alternative="sah-bp-before-securing"]') as HTMLElement;
    expect(clinical).toBeVisible();
    expect(details).not.toContainElement(clinical);
    const transfer=ref.querySelector('[data-alternative="sah-transfer-high-volume"]')!;
    expect(transfer).toBeVisible();
    expect(transfer).toHaveTextContent('Unidad neurocrítica dedicada en centro de alto volumen');
    expect(details.textContent).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
  });
});

describe('IMP-12 2B · hemorragia mayor traumática · consulta de referencia sin formulario',()=>{
  it('trauma · guía visible, seis alternativas, sin controles y opciones sin línea de tratamiento',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="trauma-major-hemorrhage"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(guideAlternatives('trauma-major-hemorrhage').length);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(6);
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(ref.querySelectorAll('[data-option-ref]')).toHaveLength(optionsCount('trauma-major-hemorrhage'));
    for(const option of ref.querySelectorAll('[data-option-ref]')){
      expect(option).toHaveTextContent('referencia sin seleccionar');
      expect(option).toHaveTextContent('Criterio por confirmar');
      expect(option).not.toHaveTextContent(/mL\s*\/\s*h/i);
    }
    const txa=ref.querySelector('[data-alternative="trauma-txa"]')!;
    expect(txa).toBeVisible();
    expect(txa).toHaveTextContent('Pauta de guía');
    expect(txa).toHaveTextContent('Ficha del producto · off-label en trauma');
    expect(txa).toHaveTextContent('1 g IV en 10 min seguido de 1 g IV en 8 h');
    expect(txa).toHaveTextContent('0.5–1 g IV 2–3 veces al día');
    expect(txa).toHaveTextContent('1 g IV cada 6–8 h (aprox. 15 mg por kg)');
    expect(txa).toHaveTextContent('máximo 1 mL/min');
    const andexanet=ref.querySelector('[data-option-ref="trauma-andexanet-conditional"]')!;
    expect(andexanet).toBeVisible();
    expect(andexanet).toHaveTextContent('opción condicionada por disponibilidad, sin preferencia sobre PCC');
    expect(andexanet).toHaveTextContent('advertencia de riesgo trombótico mayor');
    expect(andexanet).toHaveTextContent('no lo propongo con preferencia sobre PCC');
    const text=ref.textContent??'';
    expect(text).not.toMatch(/preferir andexanet|andexanet (?:como|de) primera|primera (?:línea|elección)[^.]*andexanet/i);
    expect(text).not.toMatch(/migra[ñn]a|tript[áa]n|sumatript[áa]n/i);
    expect(text).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(text).not.toMatch(NIMODIPINE_RATE);
    expect(text).not.toMatch(/PLAN CLÍNICO COMPLETO/);
  });

  it('trauma · bloques regulatorios plegados por defecto y estado regulatorio de andexanet y tranexámico dentro',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="trauma-major-hemorrhage"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const details=ref.querySelector('details[data-regulatory-block="trauma-major-hemorrhage"]') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('summary')).toHaveTextContent('Bloques regulatorios');
    expect(details).toHaveTextContent('Uso en trauma off-label');
    expect(details).toHaveTextContent('Cyklokapron');
    expect(details).toHaveTextContent('Andexxa');
    expect(details).toHaveTextContent('EU/1/18/1345/001-002');
    expect(details).toHaveTextContent('91 FR 79711');
    expect(details).toHaveTextContent('riesgo trombótico ANNEXA-I');
    const clinical=ref.querySelector('[data-alternative="trauma-reversal"]') as HTMLElement;
    expect(clinical).toBeVisible();
    expect(details).not.toContainElement(clinical);
    expect(details.textContent).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
  });
});

describe('IMP-12 2B · bloques regulatorios plegados sin controles y estables tras rerender',()=>{
  it.each(KEYS)('%s · sin input/select/button/textarea y cerrados tras rerender',async id=>{
    await i18n.changeLanguage('es');
    const ui=()=> <MemoryRouter><GuidePlans episode={clear} requested={id}/></MemoryRouter>;
    const {rerender}=render(ui());
    const block=()=>screen.getByTestId('reference-plan-document')
      .querySelector(`details[data-regulatory-block="${id}"]`) as HTMLDetailsElement|null;
    const initial=block();
    expect(initial).not.toBeNull();
    expect(initial!.open).toBe(false);
    expect(initial!.hasAttribute('open')).toBe(false);
    expect(initial!.querySelectorAll('input,select,button,textarea')).toHaveLength(0);
    rerender(ui());
    const after=block();
    expect(after).not.toBeNull();
    expect(after!.open).toBe(false);
    expect(after!.hasAttribute('open')).toBe(false);
    expect(after!.querySelectorAll('input,select,button,textarea')).toHaveLength(0);
    expect(after).toHaveTextContent('Bloques regulatorios');
  });
});

describe('IMP-12 2B · impresión A4 de la referencia',()=>{
  it.each(KEYS)('%s · impresión A4: ramas, aviso de traducción, sin estados promovidos y sin mL/h',async id=>{
    await i18n.changeLanguage('es');
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    render(<MemoryRouter><GuidePlans episode={clear} requested={id}/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    const root=document.querySelector('[data-print-document]')!;
    expect(root).toHaveTextContent(paths[id].es[1]!);
    expect(root.querySelectorAll('[data-alternative]')).toHaveLength(BRANCH_COUNT[id]);
    expect(root).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(root.querySelector('[data-guide-check]')).toBeNull();
    expect(root).not.toHaveTextContent(/plan clínico completo/i);
    expect(root.textContent).not.toMatch(/YELLOW|GREEN/);
    expect(root.textContent).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(root.textContent).not.toMatch(NIMODIPINE_RATE);
  });
});
