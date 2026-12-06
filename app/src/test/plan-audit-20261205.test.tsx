// Antigravity audit PLAN-01..05 (05/12/2026, base 3be00f5a), reproduced on 92f59d96. Synthetic data only.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AdultTreatmentPlans from '../pages/AdultTreatmentPlans';
import { labelOf, searchTools, TOOLS } from '../lib/toolCatalog';
import { verifiedFrequentPlan, emptyFrequentContext } from '../treatment-plans/verifiedFrequentPlan';

const change = (label: RegExp | string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const meds = () => [...document.querySelectorAll('[data-medication]')].map(el => el.getAttribute('data-medication'));
const omitted = (id: string) => document.querySelector(`[data-omitted="${id}"]`);

function eap(sbp: string) {
  render(<AdultTreatmentPlans />);
  change('Patología del adulto', 'edema-agudo-pulmon');
  change(/Caso de evaluación/, 'CASO SINTÉTICO: EAP');
  change('Fenotipo de EAP', 'hypertensive');
  change(/Presión sistólica/, sbp);
  change(/SpO₂/, '89');
  change('Diurético de asa previo', 'no');
  change(/Furosemida IV inicial/, '40');
}

describe('PLAN-01 · nitrate in the hypertensive EAP phenotype', () => {
  it('shows the conditional nitroglycerin card when PAS, confirmation and contraindications are concordant', () => {
    eap('185');
    change(/Conciliación de la indicación/, 'confirmed:185');
    change(/Contraindicaciones de nitratos/, 'no');
    expect(meds()).toContain('nitroglycerin');
    expect(omitted('eap-nitrate')).toBeNull();
  });
  it('never drops the card silently: editing PAS after confirming resets it and states the omission in the treatment section', () => {
    eap('185');
    change(/Conciliación de la indicación/, 'confirmed:185');
    change(/Contraindicaciones de nitratos/, 'no');
    change(/Presión sistólica/, '180');
    expect((screen.getByLabelText(/Conciliación de la indicación/) as HTMLSelectElement).value).toBe('');
    expect(meds()).not.toContain('nitroglycerin');
    const notice = omitted('eap-nitrate')!;
    expect(notice.textContent).toMatch(/No incluido en la propuesta: Nitroglicerina IV/);
    expect(notice.textContent).toMatch(/PENDIENTE DE DATOS/);
    expect(notice.textContent).not.toMatch(/microgramos\/min/);
  });
  it('keeps the approved decision: incompatible PAS or contraindication give no automatic nitrate, with the reason visible', () => {
    eap('100');
    change(/Conciliación de la indicación/, 'confirmed:100');
    change(/Contraindicaciones de nitratos/, 'no');
    expect(meds()).not.toContain('nitroglycerin');
    expect(omitted('eap-nitrate')!.textContent).toMatch(/NO INDICADO/);
    expect(screen.getByRole('button', { name: 'Validar plan completo' })).toBeDisabled();
  });
  it('adds no nitrate notice to the congestion phenotype', () => {
    render(<AdultTreatmentPlans />);
    change('Patología del adulto', 'edema-agudo-pulmon');
    change('Fenotipo de EAP', 'congestion');
    expect(omitted('eap-nitrate')).toBeNull();
  });
});

describe('PLAN-02 · oral regimen with an unsafe oral route', () => {
  it('hides the oral prednisolone card, states the omission and keeps the guard', () => {
    render(<AdultTreatmentPlans />);
    change('Patología del adulto', 'asma-adulto');
    change('Vía oral para prednisolona', 'unsafe');
    expect(meds()).not.toContain('prednisolone');
    expect(omitted('asthma-steroid-route')!.textContent).toMatch(/vía supervisada/);
    expect(screen.getByRole('button', { name: 'Validar plan completo' })).toBeDisabled();
    change('Vía oral para prednisolona', 'safe');
    expect(meds()).toContain('prednisolone');
    expect(omitted('asthma-steroid-route')).toBeNull();
  });
  it('applies the same rule to oral glucose with unsafe swallowing, keeping the hold and the other routes', () => {
    const base = { ...emptyFrequentContext, caseText: 'CASO SINTÉTICO', option: 'oral', swallow: 'unsafe' };
    const plan = verifiedFrequentPlan('hipoglucemia-adulto', base);
    expect(plan.lines.some(line => line.id === 'oral-glucose')).toBe(false);
    expect(plan.actions.find(action => action.id === 'hypo-oral-route')?.status).toBe('CONTRAINDICADO');
    expect(plan.missing).toContain('No administrar hidrato oral si deglución no segura.');
    const safe = verifiedFrequentPlan('hipoglucemia-adulto', { ...base, swallow: 'safe' });
    expect(safe.lines.some(line => line.id === 'oral-glucose')).toBe(true);
  });
});

describe('PLAN-03 · the local plan viewer is reachable from navigation', () => {
  it('lists /treatment-plans as a simulation tool in local builds and finds it by search', () => {
    const tool = TOOLS.find(item => item.to === '/treatment-plans');
    expect(tool).toBeDefined();
    expect(labelOf(tool!, {}, key => key)).toBe('Planes del adulto · simulación');
    expect(searchTools('planes', item => labelOf(item, {}, key => key)).some(match => match.tool.to === '/treatment-plans')).toBe(true);
  });
});

describe('PLAN-04 · scope options fit the control and keep their full criteria', () => {
  it.each(['sepsis-shock', 'embolia-pulmonar', 'asma-adulto'])('%s', condition => {
    render(<AdultTreatmentPlans />);
    change('Patología del adulto', condition);
    const select = screen.getByLabelText(condition === 'asma-adulto' ? 'Alcance del perfil' : 'Contexto clínico de este candidato') as HTMLSelectElement;
    for (const option of select.options) expect(option.textContent!.length).toBeLessThanOrEqual(45);
    expect(screen.getByTestId('scope-criteria').textContent).toMatch(/no gestante.*(hepática grave|hepatopatía grave)/);
  });
});

describe('PLAN-05 · pathology change versus case change', () => {
  it('keeps the case text on a pathology change and says so; a new case needs explicit confirmation', () => {
    render(<AdultTreatmentPlans />);
    change('Patología del adulto', 'ictus-isquemico');
    change(/Caso de evaluación/, 'CASO SINTÉTICO A');
    change('Patología del adulto', 'sepsis-shock');
    expect((screen.getByLabelText(/Caso de evaluación/) as HTMLTextAreaElement).value).toBe('CASO SINTÉTICO A');
    expect(screen.getByTestId('plan-condition-changed').textContent).toMatch(/mismo caso.*revisión del plan anterior queda invalidada/);
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo caso' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect((screen.getByLabelText(/Caso de evaluación/) as HTMLTextAreaElement).value).toBe('CASO SINTÉTICO A');
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo caso' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar nuevo caso' }));
    expect(screen.queryByLabelText(/Caso de evaluación/)).toBeNull();
    expect(screen.getByLabelText('Patología del adulto')).toHaveValue('');
  });
});
