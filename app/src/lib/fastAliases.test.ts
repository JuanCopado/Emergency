import { describe, expect, it } from 'vitest';
import { drugs } from '../data';
import { pediatricCatalog } from '../pediatrics/catalog';
import { ACUTE_DRUG_ALIASES, ADULT_DRUG_ALIASES, PEDIATRIC_ALIASES } from './fastAliases';
import { matchAcuteRegimens, type AcuteRegimenRef } from './fastAcute';
import { matchPediatricDrugs } from './fastInline';
import { offeredFastWeight } from '../test/writtenWeight';
import { resolveFast } from './fastResolver';

const drugOf = (q: string) => resolveFast(q).drug?.id ?? null;

describe('FAST alias map', () => {
  it('only names drugs that exist in the canonical catalogues', () => {
    const adult = new Set(drugs.map(d => d.id));
    expect(Object.keys(ADULT_DRUG_ALIASES).every(id => adult.has(id))).toBe(true);
    const pediatric = new Set(pediatricCatalog.drugs.map(d => d.id));
    expect(Object.keys(PEDIATRIC_ALIASES).every(id => pediatric.has(id))).toBe(true);
    expect(Object.keys(ACUTE_DRUG_ALIASES).length).toBeGreaterThan(0);
  });

  it.each([
    ['perfusión de noradrenalina', 'norepinephrine'], ['perfusão de noradrenalina', 'norepinephrine'], ['noradrenaline infusion', 'norepinephrine'], ['去甲肾上腺素输注', 'norepinephrine'],
    ['perfusión de adrenalina', 'epinephrine'], ['输注肾上腺素', 'epinephrine'], ['dopamina perfusión', 'dopamine'], ['fentanilo', 'fentanyl'], ['propofol 丙泊酚', 'propofol'],
    ['ketamina', 'ketamine'], ['注射吗啡', 'morphine'],
  ])('recognises %s as %s', (query, id) => {
    expect(drugOf(query)).toBe(id);
  });

  it('does not recognise a negated name in Spanish, English or Chinese', () => {
    expect(drugOf('sin noradrenalina')).toBeNull();
    expect(drugOf('without noradrenaline')).toBeNull();
    expect(drugOf('无去甲肾上腺素')).toBeNull();
  });

  it('reads a Chinese weight and still ignores a dose written in the text', () => {
    const r = resolveFast('70公斤 去甲肾上腺素输注 5 mcg/kg/min');
    expect(offeredFastWeight(r)).toBe(70);
    expect(r.doseMentioned).toBe(true);
    expect(r.drug?.id).toBe('norepinephrine');
  });

  it('keeps two different drugs ambiguous instead of choosing one', () => {
    const r = resolveFast('noradrenalina y adrenalina');
    expect(r.drug).toBeNull();
    expect(r.ambiguities).toContain('drug');
  });

  it('reaches the pediatric catalogue and the acute contracts with Chinese names', () => {
    expect(matchPediatricDrugs('布洛芬').map(d => d.id)).toEqual(['ibuprofen']);
    expect(matchPediatricDrugs('对乙酰氨基酚').map(d => d.id)).toEqual(['paracetamol']);
    const acute: AcuteRegimenRef[] = [{ id: 'status-lorazepam', label: 'l', group: 'status', group_label: 's', drug: 'Lorazepam', route: null, dose_unit: null }];
    expect(matchAcuteRegimens('劳拉西泮', acute).map(r => r.id)).toEqual(['status-lorazepam']);
  });
});

describe('FAST written dose candidate', () => {
  it('extracts one rate dose with its unit and nothing else', () => {
    expect(resolveFast('norepinephrine 0.1 mcg/kg/min 70 kg').dose).toEqual({ value: 0.1, unit: 'mcg/kg/min' });
    expect(resolveFast('noradrenalina 0.2 µg/kg/min').dose).toEqual({ value: 0.2, unit: 'mcg/kg/min' });
    expect(resolveFast('vasopressin 0.03 ui/min').dose).toEqual({ value: 0.03, unit: 'units/min' });
    expect(resolveFast('morphine 2 mg/hora').dose).toEqual({ value: 2, unit: 'mg/h' });
  });
  it('proposes nothing for a plain amount, a negated dose or two different doses', () => {
    expect(resolveFast('norepinephrine 5 mg').dose).toBeNull();
    expect(resolveFast('norepinephrine sin 0.1 mcg/kg/min').dose).toBeNull();
    const conflict = resolveFast('norepinephrine 0.1 mcg/kg/min o 0.2 mcg/kg/min');
    expect(conflict.dose).toBeNull();
    expect(conflict.ambiguities).toContain('dose');
  });
});

describe('FAST age in months', () => {
  it('reads an age written in months without deriving it from years', () => {
    expect(resolveFast('amoxicilina, 18 meses, 11 kg')).toMatchObject({ ageMonths: 18, ageYears: null, weightKg: null, weightOptions: ['11'] });
    expect(resolveFast('amoxicillin, 18 months').ageMonths).toBe(18);
    expect(resolveFast('患者 6个月，布洛芬').ageMonths).toBe(6);
    // Next to a medicine the months may be how long it is given: they are asked for, not offered (contract of 24/12/2026).
    for (const text of ['amoxicilina 18 meses 11 kg', 'isoniazida 6 meses', 'tos de 3 meses']) expect(resolveFast(text), text).toMatchObject({ ageMonths: null, ambiguities: ['age'] });
    expect(resolveFast('amoxicilina 3 años').ageMonths).toBeNull();
  });
  it('marks two different ages in months as ambiguous', () => {
    const r = resolveFast('paracetamol 6 meses y 8 meses');
    expect(r.ageMonths).toBeNull();
    expect(r.ambiguities).toContain('age');
  });
});

describe('dictated unit words', () => {
  const cases: [string, number | null, string | null][] = [
    ['noradrenalina 70 quilos 0.1 microgramas por quilo por minuto', 70, 'mcg/kg/min'],
    ['noradrenaline 70 kilos 0.1 micrograms per kilogram per minute', 70, 'mcg/kg/min'],
    ['perfusión de noradrenalina 70 kilogramos 0.1 microgramos por kilo por minuto', 70, 'mcg/kg/min'],
    ['去甲肾上腺素 70公斤 0.1微克/公斤/分钟', 70, 'mcg/kg/min'],
    ['adrenalina 2 miligramos por hora 80 kg', 80, 'mg/h'],
  ];
  it.each(cases)('reads %s', (text, weight, unit) => {
    const result = resolveFast(text);
    expect(offeredFastWeight(result)).toBe(weight);
    expect(result.dose?.unit ?? null).toBe(unit);
  });
  it('does not turn an unspoken or different unit into a dose', () => {
    expect(resolveFast('noradrenalina 70 quilos 0.1 microgramas').dose).toBeNull();
    expect(resolveFast('noradrenalina 5 mililitros por hora').dose).toBeNull();
  });
});

describe('age shorthand and allergy mentions', () => {
  it('reads "82a" as years only when attached to the number', () => {
    expect(resolveFast('perf isoproterenol BAV 3er grado, 82a').ageYears).toBe(82);
    expect(resolveFast('administrar 70 a 80 mg').ageYears).toBeNull();
  });
  it('surfaces a named allergen for review and ignores a negated one', () => {
    expect(resolveFast('no poner AAS, alérgico a salicilatos, dolor torácico').allergyMentions).toEqual(['salicilatos']);
    expect(resolveFast('allergic to penicillin, 70 kg').allergyMentions).toEqual(['penicillin']);
    expect(resolveFast('no alérgico a penicilina').allergyMentions).toEqual([]);
    expect(resolveFast('dolor torácico').allergyMentions).toEqual([]);
  });
});

describe('new synthetic emergency cases, text and dictation', () => {
  it.each([
    ['varón de 70 años 80 kilos noradrenalina 0.1 microgramos por kilo por minuto', 'norepinephrine', 80, 70, 'mcg/kg/min'],
    ['mulher de 45 anos, 60 quilos, adrenalina 2 miligramas por hora', 'epinephrine', 60, 45, 'mg/h'],
    ['70-year-old male, 75 kg, norepinephrine 0.05 mcg/kg/min, allergic to latex', 'norepinephrine', 75, 70, 'mcg/kg/min'],
    ['患者 65 岁 70公斤 去甲肾上腺素 0.1 微克/公斤/分钟', 'norepinephrine', 70, 65, 'mcg/kg/min'],
    ['72 y/o, 80 kg, dobutamine 5 mcg/kg/min', 'dobutamine', 80, 72, 'mcg/kg/min'],
  ])('reads %s', (text, drug, weight, age, unit) => {
    const result = resolveFast(text);
    expect([result.drug?.id, offeredFastWeight(result), result.ageYears, result.dose?.unit]).toEqual([drug, weight, age, unit]);
  });
  it('reads a toddler age in months with a hyphenated English phrase', () => {
    expect(resolveFast('18-month-old, 11 kg, anaphylaxis').ageMonths).toBe(18);
    expect(resolveFast('niño de 18 meses 11 kg anafilaxia').ageMonths).toBe(18);
  });
  it('keeps a conflicting weight, a negated allergy and an unwritten number out of the answer', () => {
    expect(resolveFast('adulto 70 kg o 80 kg noradrenalina').ambiguities).toContain('weight');
    expect(resolveFast('no alérgico a penicilina, 70 años').allergyMentions).toEqual([]);
    expect(resolveFast('sin alergias conocidas, 70 años').allergyMentions).toEqual([]);
    expect(resolveFast('setenta kilos noradrenalina').weightOptions).toEqual([]);
  });
});
