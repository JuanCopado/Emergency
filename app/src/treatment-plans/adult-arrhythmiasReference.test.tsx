import {describe,it,expect,afterEach,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {guideAlternatives} from './guideCase';
import {guideBranches} from './guideCase';
import {guideChoices} from './guideInterventions';
import GuidePlans from './GuidePlans';
import i18n from '../i18n';
import paths from '../clinical-guides/decisionPaths.json';
import type {GuideKey} from '../clinical-guides/guidePlanKeys';

// IMP-12 2C · arritmias del adulto: guía siempre visible, bloques regulatorios plegados.
const clear={blocking:false,conflicts:[],needsReview:[]};
const optionsCount=(key:GuideKey)=>guideBranches(key).reduce((n,b)=>n+guideChoices(b.id).length,0);
const DOSE_OR_ENERGY=/\b\d+(?:[.,]\d+)?\s*(?:julios?|j|mg|mcg|µg|μg|ml)\b/i;

afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});

describe('IMP-12 2C · adult-arrhythmias · consulta de referencia sin formulario',()=>{
  it('guía visible, seis alternativas, sin controles y sin dosis ni julios',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adult-arrhythmias"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(guideAlternatives('adult-arrhythmias').length);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(6);
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'})).toBeVisible();
    const branch=ref.querySelector('[data-alternative="arrhythmias-pending-decision"]')!;
    expect(branch).toBeVisible();
    expect(branch).toHaveTextContent('Dos guías, sin umbral único (decisión del propietario 2026-12-18)');
    expect(ref.querySelectorAll('[data-option-ref]')).toHaveLength(optionsCount('adult-arrhythmias'));
    for(const option of ref.querySelectorAll('[data-option-ref]')){expect(option).toHaveTextContent('referencia sin seleccionar');expect(option).toHaveTextContent('Criterio por confirmar');}
    const text=ref.textContent??'';
    expect(text).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(text).not.toMatch(DOSE_OR_ENERGY);
    expect(text).not.toContain('bloque de producto');
    expect(text).not.toMatch(/PLAN CLÍNICO COMPLETO/);
    expect(text).not.toMatch(/YELLOW|GREEN/);
  });

  it('bloque de decisión del propietario cerrado por defecto con ambas guías, franja 24-48 h y sin dosis',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adult-arrhythmias"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const details=ref.querySelector('details[data-pending-decision-block="adult-arrhythmias"]') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('summary')).toHaveTextContent('Dos guías, sin umbral único (decisión del propietario 2026-12-18)');
    // (2) ambas guías en los tres puntos decididos.
    expect(details).toHaveTextContent('ESC/EACTS 2024');
    expect(details).toHaveTextContent('ACC/AHA/ACCP/HRS 2023');
    expect(details).toHaveTextContent('ESC 2022');
    expect(details).toHaveTextContent('AHA 2025');
    expect(details).toHaveTextContent('ESC 2019');
    expect(details).toHaveTextContent('Adenocor, CIMA 60375');
    // (3) aviso de la franja de 24 a 48 h.
    expect(details).toHaveTextContent('franja de 24 a 48 h');
    // (5) ninguna dosis (ni cifras de dosis) en el bloque.
    expect(details).toHaveTextContent('sin cifra de dosis');
    expect(details.textContent??'').not.toMatch(/\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ml|g|j)\b/i);
  });

  it('aviso de ficha técnica de adenosina visible fuera del bloque cerrado sin abrir nada',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adult-arrhythmias"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const block=ref.querySelector('details[data-pending-decision-block="adult-arrhythmias"]') as HTMLDetailsElement;
    expect(block).not.toBeNull();
    expect(block.open).toBe(false);
    const notice=ref.querySelector('[data-adenosine-label-notice="adult-arrhythmias"]') as HTMLElement;
    expect(notice).not.toBeNull();
    expect(block.contains(notice)).toBe(false);
    expect(notice).toBeVisible();
    expect(notice).toHaveTextContent('Adenosina en trasplante cardíaco');
    expect(notice).toHaveTextContent('Adenocor, CIMA 60375');
    expect(notice).toHaveTextContent('sección 4.4');
    expect(notice).toHaveTextContent('menos de un año');
  });

  it('impresión A4: ramas, aviso de traducción, sin estados promovidos y sin cifras con unidad',async()=>{
    await i18n.changeLanguage('es');
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    render(<MemoryRouter><GuidePlans episode={clear} requested="adult-arrhythmias"/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    const root=document.querySelector('[data-print-document]')!;
    expect(root).toHaveTextContent(paths['adult-arrhythmias'].es[1]!);
    expect(root.querySelectorAll('[data-alternative]')).toHaveLength(6);
    expect(root).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(root.querySelector('[data-guide-check]')).toBeNull();
    expect(root).not.toHaveTextContent(/plan clínico completo/i);
    expect(root.textContent).not.toMatch(/YELLOW|GREEN/);
    expect(root.textContent).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(root.textContent).not.toMatch(DOSE_OR_ENERGY);
  });

  it('la rama de decisiones no mezcla texto de crisis suprarrenal y apunta a bloques visibles',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adult-arrhythmias"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const branch=ref.querySelector('[data-alternative="arrhythmias-pending-decision"]')!;
    expect(branch).toHaveTextContent('tres escenarios decididos');
    expect(branch).toHaveTextContent('Aviso visible de ficha técnica · Adenosina en trasplante cardíaco');
    expect(branch).not.toHaveTextContent(/crisis suprarrenal|Sin puntos pendientes de decisión clínica en este cuadro/i);
    const option=ref.querySelector('[data-option-ref="arrhythmias-decisions-review"]')!;
    expect(option).not.toBeNull();
    expect(option).toHaveTextContent('En arritmias del adulto se muestran los tres escenarios decididos');
    expect(option).not.toHaveTextContent(/crisis suprarrenal|Sin puntos pendientes de decisión clínica en este cuadro/i);
    expect(ref.querySelector('[data-pending-decision-block="adult-arrhythmias"] summary')).toHaveTextContent('Dos guías, sin umbral único');
    expect(ref.textContent).not.toContain('bloque de producto');
  });
});
