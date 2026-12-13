// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { emptyState, makeDoc, upsertDoc } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { toPlanInput } from './contract';

function historyOf(text: string) {
  const doc = makeDoc({ id: 'physical', name: 'Synthetic', kind: 'paste', text });
  return buildClinicalHistory(upsertDoc(emptyState(), doc));
}

describe('C47 · separate lines after a narrative heading', () => {
  it.each(['Motivo de consulta: faringoamigdalitis aguda.', 'Antecedentes personales: rinitis.'])(
    'retains the allergy warning after %s', heading => {
      const allergy = 'Alergia a penicilina documentada (urticaria).';
      const text = [heading, allergy, 'Plan: amoxicilina 1 g/8 h; reevaluar en 48 h.'].join('\n');
      const history = historyOf(text);
      expect(history.conflicts.map(c => c.code)).toContain('allergy_vs_med');
      const entry = history.sections.allergies_meds.find(entry => entry.text === allergy)!;
      const source = entry.provenance[0]!;
      expect(text.slice(source.start, source.end)).toBe(allergy);
      expect(history.sections.plan.map(p => p.text)).toContain('amoxicilina 1 g/8 h');
      expect(toPlanInput(history).contract.runtime_allowed).toBe(false);
    });

  it.each(['Motivo de consulta: disnea y tos de 2 días.', 'Antecedentes personales: hipertensión arterial.'])(
    'preserves the two weight observations after %s', heading => {
      const text = heading + '\nPeso actual 72 kg; peso basal 70 kg.';
      const history = historyOf(text);
      expect(history.vitals.map(v => v.text)).toEqual(['Peso actual 72 kg', 'peso basal 70 kg.']);
      const facts = toPlanInput(history).facts.filter(f => f.section === 'vitals');
      expect(facts.map(f => f.temporality)).toEqual(['current', 'uncertain']);
      for (const entry of history.vitals) {
        const source = entry.provenance[0]!;
        expect(text.slice(source.start, source.end)).toBe(entry.text);
      }
    });

  it('keeps a family allergy outside the patient allergy list', () => {
    const history = historyOf('Antecedentes familiares: madre con rinitis.\nMadre con alergia a penicilina documentada.\nPlan: amoxicilina 1 g/8 h.');
    expect(history.conflicts.map(c => c.code)).not.toContain('allergy_vs_med');
    expect(history.sections.allergies_meds).toHaveLength(0);
  });
});
