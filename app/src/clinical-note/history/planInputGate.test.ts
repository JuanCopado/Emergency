/**
 * CIERRE TÉCNICO P1 (06/12/2026), tarea C: negative cases of the draft contract emergency.hc-libre.plan-input 0.2.0-draft.
 * The gate never opens while the contract lacks the explicit agreement of Work and of the consumer; a note review is not a
 * clinical authorisation. Synthetic data only.
 */
import { describe, expect, it } from 'vitest';
import { emptyState, makeDoc, upsertDoc, type IntegrationState } from '../integration/engine';
import { buildClinicalHistory } from './clinicalHistory';
import { HC_PLAN_CONTRACT, payloadContentHash, planInputGate, reviewHash, toPlanInput, type HcPlanInput } from './contract';

const stateOf = (texts: string[]): IntegrationState =>
  texts.reduce((state, text, index) => upsertDoc(state, makeDoc({ id: `b${index + 1}`, name: `Aportación ${index + 1}`, kind: 'paste', text })), emptyState());

const history = buildClinicalHistory(stateOf(['Varón de 60 años. Disnea de 3 horas. Peso 80 kg. TA 130/80 mmHg. Alergia a penicilina.']));
const bound = { episode: 'ep-gate', version: history.version, hash: reviewHash(history) };
const reviewed = toPlanInput(history, bound, 'ep-gate');
const clone = (input: HcPlanInput): HcPlanInput => JSON.parse(JSON.stringify(input)) as HcPlanInput;

describe('plan-input 0.2.0-draft · gate negatives', () => {
  it('even a clean, bound, reviewed payload stays blocked: no agreement of Work and consumer', () => {
    expect(reviewed.receipt).toMatchObject({ reviewed: true, episode: 'ep-gate', rejection: null });
    const gate = planInputGate(reviewed);
    expect(gate.calculationsAllowed).toBe(false);
    expect(gate.reasons).toContain('contract_not_agreed');
    expect(gate.reasons).not.toContain('content_changed_after_review');
    expect(gate.reasons).not.toContain('unknown_contract');
    expect(HC_PLAN_CONTRACT.runtime_allowed).toBe(false);
  });

  it.each([
    ['different episode', toPlanInput(history, bound, 'ep-other'), 'receipt_rejected:episode_mismatch'],
    ['old version', toPlanInput(history, { ...bound, version: 'hc-older' }, 'ep-gate'), 'receipt_rejected:version_mismatch'],
    ['wrong hash', toPlanInput(history, { ...bound, hash: 'rv-forged' }, 'ep-gate'), 'receipt_rejected:hash_mismatch'],
    ['old version string as receipt', toPlanInput(history, history.version as never, 'ep-gate'), 'receipt_rejected:legacy_unaccredited'],
  ])('%s → rejected receipt, gate blocked', (_label, input, reason) => {
    const gate = planInputGate(input);
    expect(gate.calculationsAllowed).toBe(false);
    expect(gate.reasons).toEqual(expect.arrayContaining(['contract_not_agreed', 'no_valid_human_receipt', reason]));
  });

  it('data without provenance', () => {
    const input = clone(reviewed);
    input.facts[0]!.source = [];
    input.content_hash = payloadContentHash(input);
    expect(planInputGate(input).reasons).toContain('facts_without_provenance');
    const quoteless = clone(reviewed);
    quoteless.facts[0]!.source[0]!.quote = '';
    expect(planInputGate(quoteless).reasons).toContain('facts_without_provenance');
  });

  it('unreconciled contradictions: two contradictory weights', () => {
    const contradictory = buildClinicalHistory(stateOf(['Peso 78 kg.', 'Peso 80 kg.']));
    const input = toPlanInput(contradictory, { episode: 'ep-w', version: contradictory.version, hash: reviewHash(contradictory) }, 'ep-w');
    const weight = input.critical.find(field => field.field === 'weight');
    expect(weight?.calc_allowed_by_history).toBe(false);
    expect(planInputGate(input).reasons).toContain('critical_values_unreconciled');
    expect(planInputGate(input).calculationsAllowed).toBe(false);
  });

  it('unknown contract id or version', () => {
    for (const contract of [{ ...HC_PLAN_CONTRACT, id: 'other.plan-input' }, { ...HC_PLAN_CONTRACT, version: '0.1.0-draft' }, undefined]) {
      const input = { ...clone(reviewed), contract } as unknown as HcPlanInput;
      expect(planInputGate(input).reasons).toContain('unknown_contract');
      expect(planInputGate(input).calculationsAllowed).toBe(false);
    }
  });

  it('data corrected after review: in the history (new version) and in the payload (content hash)', () => {
    const corrected = buildClinicalHistory(stateOf(['Varón de 60 años. Disnea de 3 horas. Peso 80 kg. TA 130/80 mmHg. Alergia a penicilina.', 'Corrección: peso 82 kg.']));
    expect(corrected.version).not.toBe(history.version);
    expect(toPlanInput(corrected, bound, 'ep-gate').receipt).toMatchObject({ reviewed: false, rejection: 'version_mismatch' });
    const tampered = clone(reviewed);
    tampered.facts[0]!.text = `${tampered.facts[0]!.text} (editado)`;
    const gate = planInputGate(tampered);
    expect(gate.reasons).toContain('content_changed_after_review');
    expect(gate.calculationsAllowed).toBe(false);
  });
});
