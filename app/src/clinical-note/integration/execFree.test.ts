import { describe, expect, it } from 'vitest';
import { emptyState, findDemographics, integrate, makeDoc, type IntegratedNote, type Item } from './engine';

/** Fictitious quick-note texts (no real patient). */
const run = (text: string, quick = true): IntegratedNote => {
  const doc = makeDoc({ id: 'q', name: 'Nota rápida', kind: 'paste', text });
  return integrate({ ...emptyState(), docs: [doc] }, quick ? { quickPasteId: 'q' } : {});
};
const byRaw = (note: IntegratedNote, raw: string): Item => {
  const item = note.items.find(candidate => candidate.raw === raw);
  if (!item) throw new Error(`no item "${raw}" in ${JSON.stringify(note.items.map(i => [i.section, i.raw]))}`);
  return item;
};
const expectExact = (note: IntegratedNote, text: string) => {
  for (const item of note.items) {
    expect(item.raw).toBe(text.slice(item.start, item.end));
    expect(item.raw.trim()).not.toBe('');
  }
};

const ES = 'Varón de 72 años, HTA, DM2 y dislipemia, toma metformina 850 mg/12h y enalapril 10 mg/24h, alérgico a penicilina (urticaria). '
  + 'Acude por dolor torácico opresivo desde hace 2 h, niega disnea. TA 150/90 FC 98 SatO2 96%. Consciente, orientado, AC rítmica sin soplos. '
  + 'ECG: RS a 90 lpm, descenso ST en V4-V6. Rx tórax sin condensación. Troponina 45 ng/L. Plan: ingreso en UCI coronaria, repetir troponina a las 3 h.';

describe('quick free text ES/PT: telegraphic paragraph without headings', () => {
  it('splits one Spanish paragraph into its data, with exact offsets', () => {
    const note = run(ES);
    expectExact(note, ES);
    const demo = byRaw(note, 'Varón de 72 años');
    expect(demo.section).toBe('hpi');
    expect(demo.demographics?.sex?.value).toBe('male');
    expect(ES.slice(demo.demographics!.sex!.start, demo.demographics!.sex!.end)).toBe('Varón');
    expect(demo.demographics?.age?.value).toBe(72);
    expect(ES.slice(demo.demographics!.age!.start, demo.demographics!.age!.end)).toBe('72 años');
    expect(byRaw(note, 'HTA, DM2 y dislipemia').section).toBe('pmh');
    const meds = note.items.filter(item => item.section === 'meds').map(item => item.med?.key);
    expect(meds).toEqual(expect.arrayContaining(['metformina', 'enalapril']));
    const allergy = note.items.find(item => item.section === 'allergies');
    expect(allergy?.allergy?.polarity).toBe('allergic');
    expect(allergy?.allergy?.name).toBe('penicilina');
    const hpi = byRaw(note, 'Acude por dolor torácico opresivo desde hace 2 h, niega disnea.');
    expect(hpi.section).toBe('hpi');
    expect(hpi.negations).toContain('disnea');
    expect(byRaw(note, 'TA 150/90 FC 98 SatO2 96%.').section).toBe('vitals');
    expect(byRaw(note, 'Consciente, orientado, AC rítmica sin soplos.').section).toBe('exam');
    expect(byRaw(note, 'RS a 90 lpm, descenso ST en V4-V6.').section).toBe('ecg');
    const rx = byRaw(note, 'Rx tórax sin condensación.');
    expect(rx.section).toBe('radiology');
    expect(rx.negations.join(' ')).toContain('condensacion');
    const lab = byRaw(note, 'Troponina 45 ng/L.');
    expect(lab.section).toBe('labs');
    expect(lab.facts.some(fact => fact.key === 'tn')).toBe(true);
    expect(note.items.find(item => item.raw.startsWith('ingreso en UCI coronaria'))?.section).toBe('plan');
  });

  it('Portuguese: demographics, family apart, negated medication never becomes a drug, hedged text never becomes history', () => {
    const PT = 'Mulher, 54 anos, antecedentes de asma; a mãe com cancro da mama. Sem alergias conhecidas. Não toma medicação habitual. '
      + 'Vem por dispneia desde ontem, sem febre. Possível agudização de asma. Plano: alta com corticoide oral.';
    const note = run(PT);
    expectExact(note, PT);
    const demo = byRaw(note, 'Mulher, 54 anos');
    expect(demo.demographics?.sex?.value).toBe('female');
    expect(PT.slice(demo.demographics!.age!.start, demo.demographics!.age!.end)).toBe('54 anos');
    expect(byRaw(note, 'antecedentes de asma').section).toBe('pmh');
    expect(byRaw(note, 'a mãe com cancro da mama.').section).toBe('pmh_family');
    expect(byRaw(note, 'Sem alergias conhecidas.').allergy?.polarity).toBe('none');
    const noMeds = byRaw(note, 'Não toma medicação habitual.');
    expect(noMeds.section).toBe('meds');
    expect(noMeds.negated).toBe(true);
    expect(noMeds.med).toBeNull();
    expect(note.meds).toHaveLength(0);
    const hpi = byRaw(note, 'Vem por dispneia desde ontem, sem febre.');
    expect(hpi.section).toBe('hpi');
    expect(hpi.negations).toContain('febre');
    const hedged = byRaw(note, 'Possível agudização de asma.');
    expect(hedged.uncertain).toBe(true);
    expect(hedged.section).not.toBe('pmh');
    expect(byRaw(note, 'alta com corticoide oral.').section).toBe('plan');
  });

  it('keeps family and previous history apart, preserves negations and uncertainty', () => {
    const TEXT = 'Mujer de 80 años con antecedentes de FA anticoagulada, IAM previo en 2019. Padre fallecido por ictus. Madre alérgica a sulfamidas. '
      + 'Hermano de 50 años con DM2. Niega dolor torácico. Sospecha de TEP, no se descarta neumonía. Ecografía clínica (POCUS): sin derrame pericárdico.';
    const note = run(TEXT);
    expectExact(note, TEXT);
    const demo = byRaw(note, 'Mujer de 80 años');
    expect(demo.demographics?.sex?.value).toBe('female');
    expect(demo.demographics?.age?.value).toBe(80);
    const pmh = byRaw(note, 'con antecedentes de FA anticoagulada, IAM previo en 2019.');
    expect(pmh.section).toBe('pmh');
    for (const raw of ['Padre fallecido por ictus.', 'Madre alérgica a sulfamidas.', 'Hermano de 50 años con DM2.']) {
      const family = byRaw(note, raw);
      expect(family.section).toBe('pmh_family');
      expect(family.allergy).toBeNull();
      expect(family.demographics).toBeUndefined();
    }
    expect(note.items.some(item => item.section === 'allergies')).toBe(false);
    const denied = byRaw(note, 'Niega dolor torácico.');
    expect(denied.negated).toBe(true);
    expect(denied.negations).toContain('dolor toracico');
    const doubt = byRaw(note, 'Sospecha de TEP, no se descarta neumonía.');
    expect(doubt.uncertain).toBe(true);
    expect(doubt.negated).toBe(false);
    expect(doubt.negations).not.toContain('neumonia');
    const pocus = byRaw(note, 'sin derrame pericárdico.');
    expect(pocus.section).toBe('ultrasound');
    expect(pocus.negated).toBe(true);
  });

  it('a short inline label covers only its own data up to the next unambiguous marker', () => {
    const TEXT = 'AP: HTA, DM2, toma enalapril 20 mg/24h, NAMC. EF: consciente, TA 160/95 FC 88. Evolución favorable tras analgesia, se decide alta a domicilio.';
    const note = run(TEXT);
    expectExact(note, TEXT);
    expect(byRaw(note, 'HTA, DM2').section).toBe('pmh');
    const med = byRaw(note, 'toma enalapril 20 mg/24h');
    expect(med.section).toBe('meds');
    expect(med.med?.key).toBe('enalapril');
    const namc = byRaw(note, 'NAMC.');
    expect(namc.section).toBe('allergies');
    expect(namc.allergy?.polarity).toBe('none');
    expect(byRaw(note, 'consciente').section).toBe('exam');
    expect(byRaw(note, 'TA 160/95 FC 88.').section).toBe('vitals');
    expect(byRaw(note, 'Evolución favorable tras analgesia').section).toBe('evolution');
    expect(byRaw(note, 'se decide alta a domicilio.').section).toBe('plan');
  });

  it('surfaces contradictions instead of resolving them', () => {
    const TEXT = 'Niega alergias, alérgico a amoxicilina. Toma amoxicilina 500 mg/8h.';
    const note = run(TEXT);
    expectExact(note, TEXT);
    expect(byRaw(note, 'Niega alergias').allergy?.polarity).toBe('none');
    expect(byRaw(note, 'alérgico a amoxicilina.').allergy?.polarity).toBe('allergic');
    const codes = note.flags.map(flag => flag.code);
    expect(codes).toContain('allergy_contradiction');
    expect(codes).toContain('allergy_vs_med');
  });

  it('never invents demographics', () => {
    expect(findDemographics('Dolor lumbar de 3 años de evolución')).toBeNull();
    expect(findDemographics('La paciente refiere dolor')).toBeNull();
    expect(findDemographics('Padre de 70 años con IAM')).toBeNull();
    expect(findDemographics('Paciente de 130 años')).toBeNull();
    const subject = findDemographics('Paciente de 45 años que consulta');
    expect(subject?.sex).toBeNull();
    expect(subject?.age?.raw).toBe('45 años');
    const note = run('Dolor lumbar de 3 años de evolución, toma ibuprofeno 600 mg/8h.');
    expect(note.items.some(item => item.demographics)).toBe(false);
  });

  it('documents outside the quick input keep the previous behaviour (no demographics, no hedging marks)', () => {
    const note = run(ES, false);
    expectExact(note, ES);
    expect(note.items.some(item => item.demographics !== undefined || item.uncertain !== undefined)).toBe(false);
  });
});
