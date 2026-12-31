import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import i18n, { LANGUAGES } from '../i18n';
import { ReviewResult } from '../pages/ScoreReview';
import PediatricOutpatient, { WeightSimulation } from '../pages/PediatricOutpatient';
import { findRegimen } from '../pediatrics/catalog';
import { emptyAcuteContext, verifiedAcutePlan } from '../treatment-plans/verifiedAcutePlan';
import { emptyFourContext, verifiedFourPlan } from '../treatment-plans/verifiedFourPlan';
import { renderAt } from './render';
import { SettingsProvider } from '../state/settings';

afterEach(()=>{cleanup(); localStorage.clear();});
const separator = (intl: string) => new Intl.NumberFormat(intl, {numberingSystem:'latn',useGrouping:false}).format(0.5)[1]!;
const quantity = (text: string, decimal: string,whole='12345') => {
  expect(text).toContain(`${whole}${decimal}5`);
  expect(text).not.toMatch(whole==='12345'?/12[.,\s\u00a0\u202f]345/:/5[.,\s\u00a0\u202f]107/);
};

it.each(LANGUAGES)('$code · scalar and range retain eight significant digits without grouping', ({ code, intl }) => {
  render(<SettingsProvider><ReviewResult data={{ value: 12345.5, range: [12345.5, 12345.5] }} lang={code} use="SYNTHETIC" /></SettingsProvider>);
  const decimal = separator(intl);
  quantity(screen.getByTestId('review-result').querySelector('strong')!.textContent!, decimal);
  quantity(screen.getByTestId('review-result').querySelector('p:not(.text-sm)')!.textContent!, decimal);
});

it.each(LANGUAGES)('$code · pediatric concentration retains decimal precision', async ({ code, intl }) => {
  const regimen = findRegimen('paracetamol-pain-fever-home')!;
  const original = regimen.verified_concentrations;
  try {
    // Synthetic in-memory presentation fixture; no catalog or regimen is persisted.
    regimen.verified_concentrations = [{ mg_per_ml: 12345.5 }];
    await renderAt('/pediatrics?regimen=' + regimen.id, [{ path: '/pediatrics', element: <PediatricOutpatient /> }], code);
    const concentration = screen.getByText(/12345.*mg\/mL/, { selector: 'p.text-sm' });
    quantity(concentration.textContent!, separator(intl));
  } finally {
    if (original === undefined) delete regimen.verified_concentrations;
    else regimen.verified_concentrations = original;
  }
});

it.each(LANGUAGES)('$code · pediatric simulation retains decimal precision', async ({ code, intl }) => {
  await i18n.changeLanguage(code);
  const { container } = render(<WeightSimulation kg={12} concentration={12345.5} pt={code === 'pt'} />);
  quantity(container.textContent!, separator(intl));
  expect(container.querySelector('strong')).toHaveTextContent('180 mg');
});

it.each(LANGUAGES)('$code · acute quantities preserve point decimals in every locale', async ({ code }) => {
  // Select the language through the same application test wrapper; plan formatters are currently fixed es-ES.
  await renderAt('/synthetic', [{ path: '/synthetic', element: <div /> }], code);
  const acute = verifiedAcutePlan('sepsis-shock', { ...emptyAcuteContext, caseText: 'SYNTHETIC',
    weight: String(12345.5 / 30), crcl: '80', sbp: '120', spo2: '96', scope: 'standard', allergy: 'none',
    contextReviewed: true, preparationVerified: true, phenotype: 'sepsis', focus: 'urine', resistance: 'low',
    mrsa: 'no', respiratoryRisk: 'no', fluid: true, obesity: 'no', betaMode: 'smpc', betaReason: 'SYNTHETIC' });
  // NUM-D domain 1–180 kg: retain the original out-of-range fixture as a negative.
  expect(acute.lines.find(l => l.id === 'crystalloid')!.dose).toBe('Peso de reanimación pendiente');
  const eligible=verifiedAcutePlan('sepsis-shock',{...emptyAcuteContext,caseText:'SYNTHETIC',weight:'170.25',crcl:'80',sbp:'120',spo2:'96',scope:'standard',allergy:'none',
    contextReviewed:true,preparationVerified:true,phenotype:'sepsis',focus:'urine',resistance:'low',mrsa:'no',respiratoryRisk:'no',fluid:true,obesity:'no',betaMode:'smpc',betaReason:'SYNTHETIC'});
  quantity(eligible.lines.find(l=>l.id==='crystalloid')!.dose,'.','5107');
});

it.each(LANGUAGES)('$code · four-plan quantities preserve point decimals in every locale', async ({ code }) => {
  await renderAt('/synthetic', [{ path: '/synthetic', element: <div /> }], code);
  const four = verifiedFourPlan('embolia-pulmonar', { ...emptyFourContext, caseText: 'SYNTHETIC',
    weight: String(12345.5 / 80), crcl: '80', sbp: '120', spo2: '96', scope: 'standard', allergy: 'none',
    contextReviewed: true, preparationVerified: true, respiratoryRisk: 'no', branch: 'intermediate', option: 'ufh',
    bleeding: 'no', recentAnticoagulant: 'no', hit: 'no', riskReviewed: true });
  quantity(four.lines.find(l => l.id === 'ufh')!.dose, '.');
});
