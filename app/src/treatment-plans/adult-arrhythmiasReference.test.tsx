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
const RATE_FIGURE_SOURCE=String.raw`\d+(?:[.,]\d+)?\s*(?:ml|mg|µg|μg|mcg|ug|microgramos?)\s*(?:\/\s*kg\s*|por\s+kg\s*)?(?:\/\s*|por\s+)(?:h|horas?|min|minutos?)\b`;
const NIMODIPINE_RATE=new RegExp(
  String.raw`(?:nimodipino[^.;\n]{0,160}`+RATE_FIGURE_SOURCE+String.raw`|`+RATE_FIGURE_SOURCE+String.raw`[^.;\n]{0,160}nimodipino)`,'i');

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
    const branch=ref.querySelector('[data-alternative="pending-clinical-decision"]')!;
    expect(branch).toBeVisible();
    expect(branch).toHaveTextContent('Pendiente de decisión clínica');
    expect(ref.querySelectorAll('[data-option-ref]')).toHaveLength(optionsCount('adult-arrhythmias'));
    for(const option of ref.querySelectorAll('[data-option-ref]')){expect(option).toHaveTextContent('referencia sin seleccionar');expect(option).toHaveTextContent('Criterio por confirmar');}
    const text=ref.textContent??'';
    expect(text).not.toMatch(/mL\s*\/\s*h|mg\s*\/\s*h/i);
    expect(text).not.toMatch(NIMODIPINE_RATE);
    expect(text).not.toMatch(/PLAN CLÍNICO COMPLETO/);
    expect(text).not.toMatch(/YELLOW|GREEN/);
  });

  it('bloque pendiente de decisión clínica cerrado por defecto',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="adult-arrhythmias"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const details=ref.querySelector('details[data-pending-decision-block="adult-arrhythmias"]') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(details.hasAttribute('open')).toBe(false);
    expect(details.querySelector('summary')).toHaveTextContent('Pendiente de decisión clínica');
    expect(details).toHaveTextContent('anticoagulación');
    expect(details).toHaveTextContent('Procainamida');
    expect(details).toHaveTextContent('Adenosina');
    expect(details).toHaveTextContent('no se presenta como recomendación clínica');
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
    expect(root.textContent).not.toMatch(NIMODIPINE_RATE);
  });
});
