import { expect, it } from 'vitest';
import { parseDecimal } from '../lib/format';
import { parsePositive } from '../clinical-guides/potassiumCheck';
import { emptyState } from '../clinical-note/integration/engine';
import { emptyAcuteContext, verifiedAcutePlan } from './verifiedAcutePlan';
import { emptyFourContext, verifiedFourPlan } from './verifiedFourPlan';
import { emptyFrequentContext, verifiedFrequentPlan } from './verifiedFrequentPlan';
import { copdNivAssessment, type NivInput } from './copdNiv';
import { checkPeripheralKcl } from './kclReview';
import { noridem, regimens } from './guideRegimens';
import { episodePlanFacts, type EpisodePlanFacts } from './episodePlanFacts';

const rejected = ['0,5', '1,000', '1.000', '8.000', '0,1', '1.000,5', '1 000', ' 0.5 ', '0.5 ', ' 0.5', '\t0.5', '1e3', '-0.5', '+0.5', 'Infinity', 'NaN'];
const accepted = [['1000', 1000], ['0.1', 0.1], ['1000.5', 1000.5]] as const;
const blank = { workspaceText: '', integration: emptyState(), age: '', ageUnit: 'years' as const, therapyWeight: '', allergies: '', meds: '' };
const facts = (weight: string): EpisodePlanFacts => episodePlanFacts({ ...blank, therapyWeight: weight });
const niv: NivInput = { guideline: 'bts-ics', ph: '7.3', co2: '7', co2Unit: 'kpa', optimalTreatment: 'yes', respRate: '24', gcs: '15', vomiting: 'no', airway: 'preserved', haemodynamic: 'stable', arrest: 'no', nivFailure: 'no', expertTeam: 'yes' };
const kcl = { kclProduct: 'es-61371', kclReviewedProduct: 'es-61371', kclRenal: 'clear', kclDiuresis: 'verified', kAmount: '20', kDiluent: '490', kVolume: '500', kConcentration: '40', kRate: '10', kDaily: '20' };

const rejectors: [string, (raw: string) => boolean][] = [
  ['acute', raw => verifiedAcutePlan('sepsis-shock', { ...emptyAcuteContext, crcl: raw }).missing.join(' ').includes('Aclarar ClCr')],
  ['four', raw => verifiedFourPlan('embolia-pulmonar', { ...emptyFourContext, crcl: raw, weight: '70' }).missing.join(' ').includes('ClCr revisado')],
  ['frequent', raw => verifiedFrequentPlan('hipoglucemia-adulto', { ...emptyFrequentContext, glucose: raw, glucoseUnit: 'mmol' }).missing.join(' ').includes('requiere glucemia medida')],
  ['NIV', raw => copdNivAssessment({ ...niv, co2: raw }).reasons.join(' ').includes('Falta CO₂')],
  ['KCl', raw => checkPeripheralKcl({ ...kcl, kRate: raw }).issue.includes('Transcribir seis cantidades positivas')],
  ['potassium sample', raw => parsePositive(raw) === undefined],
  ['guide regimen', raw => !regimens('hsv').find(p => p.id === 'hikma-dialysis')!.eligible!({ ...facts('70'), values: { weight: raw, crcl: '80' } })],
  ['episode manual weight', raw => facts(raw).values.weight === undefined],
  ['episode manual age', raw => episodePlanFacts({ ...blank, age: raw }).values.age === undefined],
];
for (const [name, rejects] of rejectors) it.each(rejected)(`${name} rejects %s through its existing data gate`, raw => expect(rejects(raw)).toBe(true));

it('rejects a comma in a gram amount rather than normalizing it to an eligible regimen', () => {
  expect(noridem({ ...facts('70'), values: { crcl: '80' } }, { ampBase: '8,000', ampCount: '4' }).issue).toContain('Transcribir');
});

it.each(accepted)('preserves canonical parsers while enforcing the approved patient-weight domain %s = %s', (raw, expected) => {
  expect(parseDecimal(raw)).toBe(expected);
  expect(parsePositive(raw)).toBe(expected);
  expect(facts(raw).values.weight).toBe(expected>=1&&expected<=180?String(expected):undefined);
  const e = { ...facts('70'), values: { weight: raw, crcl: '80' } };
  expect(regimens('hsv').find(p => p.id === 'hikma-dialysis')!.eligible!(e)).toBe(expected>=1&&expected<=180);
});

it('preserves existing domain limits, fractional values and KCl hundredths comparisons', () => {
  for (const crcl of ['0.1', '80']) {
    expect(verifiedAcutePlan('sepsis-shock', { ...emptyAcuteContext, crcl }).missing.join(' ')).not.toContain('Aclarar ClCr');
    expect(verifiedFourPlan('embolia-pulmonar', { ...emptyFourContext, crcl, weight: '70' }).missing.join(' ')).not.toContain('ClCr revisado');
  }
  for (const raw of ['1000', '1000.5']) {
    const plan = verifiedAcutePlan('edema-agudo-pulmon', { ...emptyAcuteContext, priorLoop: 'yes', priorDose: raw, loopFactor: '1', congestion: true });
    expect(plan.lines.find(l => l.id === 'furosemide')!.dose).toContain(raw === '1000' ? '500 mg' : '500.25 mg');
  }
  expect(checkPeripheralKcl(kcl).issue).toBe('');
  expect(checkPeripheralKcl({ ...kcl, kRate: '0.1' }).issue).toBe('');
  expect(copdNivAssessment(niv).criteriaMet).toBe(true);
  expect(noridem({ ...facts('70'), values: { crcl: '80' } }, { ampBase: '8', ampCount: '4' }).issue).toBe('');
  expect(verifiedAcutePlan('sepsis-shock', { ...emptyAcuteContext, crcl: '1000.5' }).missing.join(' ')).toContain('Aclarar ClCr');
});
