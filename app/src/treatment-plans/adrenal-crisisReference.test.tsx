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

// IMP-12 2C · crisis suprarrenal: guía siempre visible, bloques plegados.
const clear={blocking:false,conflicts:[],needsReview:[]};
const optionsCount=(key:GuideKey)=>guideBranches(key).reduce((n,b)=>n+guideChoices(b.id).length,0);

afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});

describe('IMP-12 2C · adrenal-crisis · consulta de referencia sin formulario',()=>{
  it('guía visible, cinco alternativas, sin controles y sin dosis ni mL/h',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adrenal-crisis"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(guideAlternatives('adrenal-crisis').length);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(5);
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'})).toBeVisible();
    const branch=ref.querySelector('[data-alternative="recognition-and-triggers"]')!;
    expect(branch).toBeVisible();
    expect(branch).toHaveTextContent('crisis suprarrenal');
    expect(ref.querySelectorAll('[data-option-ref]')).toHaveLength(optionsCount('adrenal-crisis'));
    for(const option of ref.querySelectorAll('[data-option-ref]')){expect(option).toHaveTextContent('referencia sin seleccionar');expect(option).toHaveTextContent('Criterio por confirmar');}
    const text=ref.textContent??'';
    expect(text).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);


    expect(text).not.toMatch(/PLAN CLÍNICO COMPLETO/);
    expect(text).not.toMatch(/YELLOW|GREEN/);
  });

  it('bloque sin puntos pendientes de decisión clínica cerrado por defecto',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adrenal-crisis"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const details=ref.querySelector('details[data-pending-decision-block="adrenal-crisis"]') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('summary')).toHaveTextContent('Sin puntos pendientes de decisión clínica');
    expect(details).toHaveTextContent('Sin puntos pendientes de decisión clínica en este cuadro.');
  });

  it('impresión A4: ramas, aviso de traducción, sin estados promovidos y sin cifras con unidad',async()=>{
    await i18n.changeLanguage('es');
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    render(<MemoryRouter><GuidePlans episode={clear} requested="adrenal-crisis"/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    const root=document.querySelector('[data-print-document]')!;
    expect(root).toHaveTextContent(paths['adrenal-crisis'].es[1]!);
    expect(root.querySelectorAll('[data-alternative]')).toHaveLength(5);
    expect(root).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(root.querySelector('[data-guide-check]')).toBeNull();
    expect(root).not.toHaveTextContent(/plan clínico completo/i);
    expect(root.textContent).not.toMatch(/YELLOW|GREEN/);
    expect(root.textContent).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(root.textContent).not.toMatch(/\b\d+\s*mg\b/i);
    expect(root.textContent).not.toMatch(/\b\d+\s*mL\b/i);
  });

  it('la rama de decisiones no mezcla texto de arritmias y conserva sus referencias propias',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adrenal-crisis"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const branch=ref.querySelector('[data-alternative="adrenal-pending-decision"]')!;
    expect(branch).not.toBeNull();
    expect(branch).toHaveTextContent('Sin puntos pendientes de decisión clínica');
    expect(branch).not.toHaveTextContent(/arritmias|adenosina/i);
    const option=ref.querySelector('[data-option-ref="adrenal-decisions-review"]')!;
    expect(option).not.toBeNull();
    expect(option).toHaveTextContent('Sin puntos pendientes de decisión clínica');
    expect(option).not.toHaveTextContent(/arritmias|adenosina/i);
    expect(ref.textContent).not.toMatch(/arritmias|adenosina/i);
    expect(ref.textContent).not.toContain('bloque de producto');
  });
});
