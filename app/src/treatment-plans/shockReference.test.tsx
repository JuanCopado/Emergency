import {describe,it,expect,afterEach,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {guideAlternatives} from './guideCase';
import GuidePlans from './GuidePlans';
import i18n from '../i18n';
import paths from '../clinical-guides/decisionPaths.json';
import {DOSE_FIGURE} from './shockDoseFigure';

const clear={blocking:false,conflicts:[],needsReview:[]};
afterEach(()=>{cleanup();vi.restoreAllMocks();document.body.classList.remove('print-plan-document');});
const causes=['sepsis-shock','cardiogenic-shock','trauma-major-hemorrhage','anaphylaxis','pulmonary-embolism',
  'cardiac-tamponade-pericardial-emergency','tension-pneumothorax','adrenal-crisis','obstetric-emergencies','pediatric-shock'];
describe('IMP-12 2A · shock · consulta de referencia sin formulario',()=>{
  it('shock indiferenciado · enlaces a las guías de causa, alternativas visibles y sin controles de formulario',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="undifferentiated-shock"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const aside=ref.querySelector('[data-guide-derivation="undifferentiated-shock"]')!;
    expect(aside).not.toBeNull();
    expect(aside.textContent).not.toMatch(/puerperio/i);
    const links=[...aside.querySelectorAll('a')].map(a=>a.getAttribute('href'));
    for(const id of causes)expect(links).toContain('/guides/'+id);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(5);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(guideAlternatives('undifferentiated-shock').length);
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(ref).toHaveTextContent('consultable sin rellenar el formulario');
  });
  it('shock cardiogénico · derivación, cinco ramas visibles y sin pauta numérica',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="cardiogenic-shock"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const aside=ref.querySelector('[data-guide-derivation="cardiogenic-shock"]')!;
    expect(aside).not.toBeNull();
    expect(aside.querySelectorAll('a').length).toBeGreaterThan(0);
    expect(ref.querySelectorAll('[data-alternative]')).toHaveLength(5);
    expect(ref.querySelector('input,select,textarea')).toBeNull();
    expect(ref.textContent).not.toMatch(DOSE_FIGURE);
  });
  it.each(['undifferentiated-shock','cardiogenic-shock'] as const)('%s · impresión A4 de la referencia: ramas, derivación, aviso de traducción y ninguna cifra con unidad (m-8, B-1)',async id=>{
    await i18n.changeLanguage('es');
    const print=vi.spyOn(window,'print').mockImplementation(()=>{});
    render(<MemoryRouter><GuidePlans episode={clear} requested={id}/></MemoryRouter>);
    fireEvent.click(screen.getByRole('button',{name:'Imprimir / guardar PDF (A4)'}));
    await waitFor(()=>expect(print).toHaveBeenCalledOnce());
    const root=document.querySelector('[data-print-document]')!;
    expect(root).toHaveTextContent(paths[id].es[1]!);
    expect(root.querySelectorAll('[data-alternative]')).toHaveLength(5);
    expect(root.querySelector('[data-guide-derivation="'+id+'"]')).not.toBeNull();
    expect(root).toHaveTextContent('TRADUCCIÓN CLÍNICA PENDIENTE');
    expect(root.querySelector('[data-guide-check]')).toBeNull();
    expect(root.textContent).not.toMatch(DOSE_FIGURE);
    expect(root.textContent).not.toMatch(/YELLOW|GREEN/);
    expect(root).not.toHaveTextContent(/plan clínico completo/i);
  });
});
