import {describe,it,expect,afterEach} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {cleanup,render,screen} from '@testing-library/react';
import {guideAlternatives} from './guideCase';
import GuidePlans from './GuidePlans';
import i18n from '../i18n';

const clear={blocking:false,conflicts:[],needsReview:[]};
afterEach(cleanup);
const causes=['sepsis-shock','cardiogenic-shock','trauma-major-hemorrhage','anaphylaxis','pulmonary-embolism',
  'cardiac-tamponade-pericardial-emergency','tension-pneumothorax','adrenal-crisis','obstetric-emergencies','pediatric-shock'];
describe('IMP-12 2A · shock · consulta de referencia sin formulario',()=>{
  it('shock indiferenciado · enlaces a las guías de causa, alternativas visibles y sin controles de formulario',async()=>{
    await i18n.changeLanguage('es');
    render(<MemoryRouter><GuidePlans episode={clear} requested="undifferentiated-shock"/></MemoryRouter>);
    const ref=screen.getByTestId('reference-plan-document');
    const aside=ref.querySelector('[data-guide-derivation="undifferentiated-shock"]')!;
    expect(aside).not.toBeNull();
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
    expect(ref.textContent).not.toMatch(/mL\/h|\/kg\/min|mcg|µg/i);
  });
});
