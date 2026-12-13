// @vitest-environment node
// C47 B1: documentary classification only. Synthetic data, no clinical release or calculation authorisation.
import { describe, expect, it } from 'vitest';
import { emptyState, integrate, makeDoc, upsertDoc } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { toPlanInput } from './contract';
import { renderHistory } from './historyDocument';

const stateOf = (text: string) => upsertDoc(emptyState(), makeDoc({ id: 'b1', name: 'Aportación 1', kind: 'paste', text }));
const sectionSix = (text: string) => text.slice(text.indexOf('\n6. '), text.indexOf('\n7. '));

describe('C47 B1 · SpO2 with explicit temporal qualifiers in the principal history', () => {
  it.each(['', 'Plan:\n', 'Plan: control ambulatorio.\n'])('keeps labelled observations outside the preceding plan: %s', prefix => {
    const text = prefix + 'CASE B1: SpO2 basal 94 %; SpO2 actual 88 %';
    const history = buildClinicalHistory(stateOf(text));
    expect(history.vitals.map(v => v.text)).toEqual(['CASE B1: SpO2 basal 94 %', 'SpO2 actual 88 %']);
    for (const vital of history.vitals) {
      const source = vital.provenance[0]!;
      expect(text.slice(source.start, source.end)).toBe(vital.text);
    }
    expect(history.sections.plan.map(p => p.text).join(' ')).not.toContain('SpO2');
  });

  it.each([
    ['SpO2 basal 94 %; SpO2 actual 88 %', ['uncertain', 'current']],
    ['SpO2 92 % basal y 88 % ahora', ['uncertain']],
    ['SpO₂ basal 94 %', ['uncertain']],
    ['SpO2 actual 88 %', ['current']],
  ])('does not tag a baseline or a mixed literal as a current fact: %s', (text, expected) => {
    const payload = toPlanInput(buildClinicalHistory(stateOf(text)));
    expect(payload.facts.map(f => f.temporality)).toEqual(expected);
    expect(payload.facts.every(f => f.value === null && f.unit === null)).toBe(true);
    expect(payload.contract.runtime_allowed).toBe(false);
  });
  it.each([
    ['SpO2 basal 94 %; SpO2 actual 88 %', ['SpO2 basal 94 %', 'SpO2 actual 88 %']],
    ['SpO₂ basal 94 %; SpO₂ actual 88 %.', ['SpO₂ basal 94 %', 'SpO₂ actual 88 %.']],
    ['SatO2 basal: 94 %; SatO2 actual: 88 %.', ['SatO2 basal: 94 %', 'SatO2 actual: 88 %.']],
  ] as const)('places both observations from %s in section 6 with exact provenance', (text, literals) => {
    const state = stateOf(text);
    const history = buildClinicalHistory(state);
    expect(history.vitals.map(entry => entry.text)).toEqual(literals);
    expect(history.unclassified).toEqual([]);
    for (const entry of history.vitals) {
      expect(entry.provenance).toHaveLength(1);
      const source = entry.provenance[0]!;
      expect(source).toMatchObject({ docId: 'b1', batch: 1, quote: entry.text });
      expect(text.slice(source.start, source.end)).toBe(entry.text);
    }
    const report = renderHistory(history, { language: 'es' });
    for (const literal of literals) {
      expect(sectionSix(report)).toContain(`${literal} ⟨aportación 1⟩`);
      expect(report.split(literal)).toHaveLength(2);
    }
    const contract = toPlanInput(history);
    expect(contract.facts.map(fact => [fact.section, fact.text])).toEqual(literals.map(text => ['vitals', text]));
    expect(contract.contract.runtime_allowed).toBe(false);
    // This repair classifies the written observation; it does not create numeric facts or select a current value.
    expect(integrate(state, { narrative: true }).items.flatMap(item => item.facts)).toEqual([]);
    expect(history.conflicts.some(conflict => conflict.code === 'vital_value_conflict')).toBe(false);
  });

  it.each(['Alergias: alergia a penicilina con exantema.', 'Medicación habitual: enalapril 10 mg cada 24 h.'])(
    'does not absorb a measured SpO2 line into %s', heading => {
      const history = buildClinicalHistory(stateOf(`${heading}\nSpO2 basal 94 %; SpO2 actual 88 %`));
      expect(history.vitals.map(entry => entry.text)).toEqual(['SpO2 basal 94 %', 'SpO2 actual 88 %']);
      expect(history.sections.allergies_meds.map(entry => entry.text).join(' ')).not.toContain('SpO2');
      expect(history.sections.allergies_meds).toHaveLength(1);
    });

  it('preserves the existing B2 wording and both written percentages', () => {
    const text = 'SpO2 92 % basal y 88 % ahora';
    const history = buildClinicalHistory(stateOf(text));
    expect(history.vitals.map(entry => entry.text)).toEqual([text]);
    expect(sectionSix(renderHistory(history, { language: 'es' }))).toContain(`${text} ⟨aportación 1⟩`);
    expect(toPlanInput(history).contract.runtime_allowed).toBe(false);
  });

  it.each([
    'CASE B1: SpO2 objetivo 94 %',
    'No consta SpO2 actual', 'SpO2 actual no medida', 'SpO2 basal', 'SpO2 actual',
    'SpO2 objetivo 94 %', 'FiO2 basal 40 %', 'SpO2 actual 88 mg', 'SpO2 actual 8800 %',
    'SpO2 actual 94 % no confirmada',
  ])('does not promote a missing, uncertain, unrelated or malformed observation: %s', text => {
    const history = buildClinicalHistory(stateOf(text));
    expect(history.vitals).toEqual([]);
    expect([...Object.values(history.sections).flat(), ...history.unclassified].map(entry => entry.text)).toContain(text);
  });

  it('keeps a plan instruction under its heading', () => {
    const history = buildClinicalHistory(stateOf('Plan: mantener SpO2 basal 94 %'));
    expect(history.vitals).toEqual([]);
    expect(history.sections.plan.map(entry => entry.text)).toEqual(['mantener SpO2 basal 94 %']);
  });

  it('keeps an explicit past-history heading instead of promoting it to current vital signs', () => {
    const history = buildClinicalHistory(stateOf('Antecedentes: SpO2 basal 94 %'));
    expect(history.vitals).toEqual([]);
    expect(history.sections.background.map(entry => entry.text)).toContain('SpO2 basal 94 %');
  });
});

// Composite retest requested by Work (PR253): B2 and separators after «Plan», out-of-range percentages and the
// preservation of plan instructions written before or after the observation. Synthetic data only.
describe('C47 composite retest · observations after «Plan» and out-of-range percentages', () => {
  it.each([
    ['B2 after a plan', 'Plan: seguimiento.\nSpO2 92 % basal y 88 % ahora', ['SpO2 92 % basal y 88 % ahora'], ['seguimiento.']],
    ['B2 with prefix after a plan', 'Plan: seguimiento.\nCASE B2: SpO2 92 % basal y 88 % ahora', ['CASE B2: SpO2 92 % basal y 88 % ahora'], ['seguimiento.']],
    ['B2 under an empty plan heading', 'Plan:\nSpO2 92 % basal y 88 % ahora', ['SpO2 92 % basal y 88 % ahora'], []],
    ['B1 with a final separator', 'Plan: seguimiento.\nSpO2 basal 94 %; SpO2 actual 88 %;', ['SpO2 basal 94 %', 'SpO2 actual 88 %'], ['seguimiento.']],
    ['B1 with prefix and final separator', 'Plan: seguimiento.\nCASE B1: SpO2 basal 94 %; SpO2 actual 88 %;', ['CASE B1: SpO2 basal 94 %', 'SpO2 actual 88 %'], ['seguimiento.']],
    ['earlier instructions', 'Plan: control ambulatorio. Reevaluar en 24 h.\nCASE B1: SpO2 basal 94 %; SpO2 actual 88 %', ['CASE B1: SpO2 basal 94 %', 'SpO2 actual 88 %'], ['control ambulatorio.', 'Reevaluar en 24 h.']],
    ['an instruction after the observation', 'Plan: seguimiento.\nSpO2 basal 94 %; SpO2 actual 88 %. Avisar si empeora.', ['SpO2 basal 94 %', 'SpO2 actual 88 %.'], ['seguimiento.', 'Avisar si empeora.']],
    ['a clause after B2', 'Plan: seguimiento.\nSpO2 92 % basal y 88 % ahora; avisar si baja', ['SpO2 92 % basal y 88 % ahora'], ['seguimiento.', 'avisar si baja']],
    ['a later plan line', 'Plan: seguimiento.\nSpO₂ 92 % basal y 88 % ahora.\nReevaluar en 2 h.', ['SpO₂ 92 % basal y 88 % ahora.'], ['seguimiento.', 'Reevaluar en 2 h.']],
  ] as const)('%s: observations go to section 6 and instructions stay in the plan', (_, text, vitals, plan) => {
    const history = buildClinicalHistory(stateOf(text));
    expect(history.vitals.map(entry => entry.text)).toEqual(vitals);
    expect(history.sections.plan.map(entry => entry.text)).toEqual(plan);
    expect(history.unclassified).toEqual([]);
    for (const entry of [...history.vitals, ...history.sections.plan]) {
      const source = entry.provenance[0]!;
      expect(source).toMatchObject({ docId: 'b1', batch: 1, quote: entry.text });
      expect(text.slice(source.start, source.end)).toBe(entry.text);
    }
    const report = renderHistory(history, { language: 'es' });
    for (const literal of vitals) {
      expect(sectionSix(report)).toContain(`${literal} ⟨aportación 1⟩`);
      expect(report.split(literal)).toHaveLength(2);
    }
    const contract = toPlanInput(history);
    expect(contract.facts.every(fact => fact.value === null && fact.unit === null)).toBe(true);
    // A baseline or mixed literal is never tagged as a current fact.
    for (const fact of contract.facts) if (/basal/u.test(fact.text)) expect(fact.temporality).toBe('uncertain');
    expect(contract.contract.runtime_allowed).toBe(false);
  });

  it.each([
    ['SpO2 basal 999 %', [], ['SpO2 basal 999 %']],
    ['SpO2 actual 999 %', [], ['SpO2 actual 999 %']],
    ['Plan: seguimiento.\nSpO2 basal 999 %', [], ['SpO2 basal 999 %']],
    ['Plan: seguimiento.\nSpO2 actual 999 %', [], ['SpO2 actual 999 %']],
    ['Plan: seguimiento.\nSpO2 basal 94 %; SpO2 actual 999 %', ['SpO2 basal 94 %'], ['SpO2 actual 999 %']],
    ['SpO2 basal 999 %; SpO2 actual 88 %', ['SpO2 actual 88 %'], ['SpO2 basal 999 %']],
  ] as const)('keeps an out-of-range percentage as a literal that needs classification: %s', (text, vitals, unclassified) => {
    const history = buildClinicalHistory(stateOf(text));
    expect(history.vitals.map(entry => entry.text)).toEqual(vitals);
    expect(history.unclassified.map(entry => entry.text)).toEqual(unclassified);
    expect(history.sections.plan.map(entry => entry.text).join(' ')).not.toContain('999');
    expect(sectionSix(renderHistory(history, { language: 'es' }))).not.toContain('999');
    const impossible = toPlanInput(history).facts.filter(fact => fact.text.includes('999'));
    expect(impossible).toHaveLength(1);
    expect(impossible[0]).toMatchObject({ temporality: 'uncertain', value: null, unit: null });
  });
});

describe('C47 physical acceptance · reviewed observations', () => {
  it('does not treat bare temporal percentages as drugs or inherited doses', () => {
    const text = 'Constantes: Peso actual 72 kg; peso basal 70 kg. SpO2 basal 92 %; SpO2 actual 88 %.\nPlan: amoxicilina 1 g/8 h; basal 92 %; actual 88 %; reevaluar en 48 h.';
    const history = buildClinicalHistory(stateOf(text));
    expect(history.conflicts.map(c => c.code)).not.toContain('med_dose_discrepancy');
    expect(history.note.items.filter(i => i.med).map(i => i.med?.key)).toEqual(['amoxicilina']);
    const fact = toPlanInput(history).facts.find(f => f.text === 'basal 92 %');
    expect(fact).toMatchObject({temporality: 'uncertain', value: null, unit: null});
    const plan = history.sections.plan.map(p => p.text);
    expect(plan).toEqual(['amoxicilina 1 g/8 h', 'basal 92 %', 'actual 88 %', 'reevaluar en 48 h.']);
  });

  it('retains actual medication concentration conflicts', () => {
    const history = buildClinicalHistory(stateOf('Plan: lidocaina 1 %; lidocaina 2 %.'));
    expect(history.conflicts.map(c => c.code)).toContain('med_dose_discrepancy');
  });

  it('places explicit measurements inside an inline plan in section 6', () => {
    const text = 'Plan: ceftriaxona 1 g/24 h intravenosa; SpO2 basal 94 %; SpO2 actual 88 %; control de constantes cada 6 h.';
    const history = buildClinicalHistory(stateOf(text));
    expect(history.vitals.map(v => v.text)).toEqual(['SpO2 basal 94 %', 'SpO2 actual 88 %']);
    expect(history.sections.plan.map(p => p.text)).toEqual(['ceftriaxona 1 g/24 h intravenosa', 'control de constantes cada 6 h.']);
    for (const entry of [...history.vitals, ...history.sections.plan]) {
      const source = entry.provenance[0]!;
      expect(text.slice(source.start, source.end)).toBe(entry.text);
    }
  });

  it.each([[80, 78], [72, 70]])('preserves baseline weight with its qualifier alongside %s kg', (current, basal) => {
    const text = `Peso actual ${current} kg; peso basal ${basal} kg.`;
    const history = buildClinicalHistory(stateOf(text));
    const literal = `peso basal ${basal} kg.`;
    expect(history.vitals.map(v => v.text)).toContain(literal);
    expect(toPlanInput(history).facts.find(f => f.text === literal)).toMatchObject({temporality: 'uncertain', value: null, unit: null});
    expect(sectionSix(renderHistory(history, {language: 'es'}))).toContain(literal);
  });
});
