import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import i18n from '../i18n';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';
import { reconcile } from '../clinical-note/factReconciliation';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

afterEach(cleanup);
type Api = ReturnType<typeof useClinicalNoteDraft>;
let api: Api, facts: ReturnType<typeof episodePlanFacts>;
function Probe() {
  api = useClinicalNoteDraft();
  const d = api.draft;
  facts = episodePlanFacts({ episodeId: d.encounter, sourceRevision: d.planFactSourceRevision, workspaceText: d.workspaceText, integration: d.integration, age: d.age, ageUnit: d.ageUnit, therapyWeight: d.therapyWeight,
    allergies: d.allergies, vitalDraft: d.vitalDraft, vitalSets: d.vitalSets, reconciliationReceipts: d.planFactReceipts } as unknown as Parameters<typeof episodePlanFacts>[0]);
  return <EpisodeFactsPanel episode={facts} />;
}
const language = async (code: string) => { await act(async () => { await i18n.changeLanguage(code); }); };
const start = async (text: string) => {
  await i18n.changeLanguage('es');
  render(<MemoryRouter><ClinicalNoteDraftProvider><Probe /></ClinicalNoteDraftProvider></MemoryRouter>);
  act(() => api.setDraft(d => ({ ...d, workspaceText: text })));
};
const confirm = () => fireEvent.click(screen.getAllByRole('button').filter(b => /peso actual|Confirmar/.test(b.textContent ?? ''))[0]!);

it.each(['Paciente de 70 años. Peso 72 kg. TA 120/80.', 'Peso 72 kg.\nPeso 80 kg.'])('a change of language withdraws the confirmed weight of the episode: %s', async text => {
  await start(text);
  expect(facts.values.weight).toBeUndefined();
  confirm();
  expect(facts.values.weight).toBe('72');
  act(() => api.setDraft(d => ({ ...d, clinicianReviewed: true })));
  const revision = api.draft.adultPlanRevision;
  await language('pt');
  expect(facts.values.weight).toBeUndefined();
  expect(api.draft.planFactReceipts).toEqual([]);
  expect(api.draft.clinicianReviewed).toBe(false);
  expect(api.draft.adultPlanRevision).toBeGreaterThan(revision);
  // Going back does not revive it; the text itself is untouched.
  await language('es');
  expect(facts.values.weight).toBeUndefined();
  expect(api.draft.workspaceText).toBe(text);
  confirm();
  expect(facts.values.weight).toBe('72');
});

it('withdraws it from the clinical history and from the plan that used it, and leaves a typed weight alone', async () => {
  await start('Peso 72 kg.');
  const source = { id: 's', docId: 'd', order: 1, text: 'Peso 72 kg.' };
  const pending = reconcile([source]).weight;
  const receipt = { field: 'weight' as const, value: '72', fingerprint: pending.fingerprint, numericSourceFingerprint: pending.numericSourceFingerprint! };
  expect(reconcile([source], [receipt]).weight.value).toBe('72');
  act(() => api.setDraft(d => ({ ...d, therapyWeight: '71', hcLibre: { ...d.hcLibre, receipts: [receipt] } })));
  act(() => api.setDraft(d => ({ ...d, adultPlanDrafts: { x: { context: { weight: '72', phenotype: 'shock' }, review: { ok: true }, version: 1 } } } as unknown as typeof d)));
  await language('en');
  expect(api.draft.hcLibre.receipts).toEqual([]);
  expect(api.draft.adultPlanDrafts.x).toMatchObject({ context: { weight: '', phenotype: 'shock' }, review: null, version: 2 });
  expect(api.draft.therapyWeight).toBe('71');
});

it('keeps the weights typed by hand in the plan when the confirmation of another one is withdrawn', async () => {
  await start('Paciente de 70 años. Peso 72 kg. TA 120/80.');
  confirm();
  act(() => api.setDraft(d => ({ ...d, adultPlanDrafts: { x: { context: { weight: '75', resuscitationWeight: '70' }, review: null, version: 1 } } } as unknown as typeof d)));
  await language('pt');
  expect(api.draft.planFactReceipts).toEqual([]);
  expect(api.draft.adultPlanDrafts.x).toMatchObject({ context: { weight: '75', resuscitationWeight: '70' } });
});
