import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft } from '../clinical-note/draft';
import { reconcile } from '../clinical-note/factReconciliation';
import EpisodeFactsPanel from '../treatment-plans/EpisodeFactsPanel';
import { episodePlanFacts } from '../treatment-plans/episodePlanFacts';

// Owner contract of 24/12/2026: a change of language or of the text withdraws the confirmed age; a typed one stays.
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
const TEXT = 'Paciente de 70 años. TA 120/80.';
const change = { language: async () => { await act(async () => { await i18n.changeLanguage('pt'); }); }, text: () => { act(() => api.setDraft(d => ({ ...d, workspaceText: `${d.workspaceText} Tos.` }))); return Promise.resolve(); } };
const patch = (value: Record<string, unknown>) => { act(() => api.setDraft(d => ({ ...d, ...value }) as typeof d)); };
const start = async (text = TEXT) => {
  await i18n.changeLanguage('es');
  render(<MemoryRouter><ClinicalNoteDraftProvider><Probe /></ClinicalNoteDraftProvider></MemoryRouter>);
  patch({ workspaceText: text });
};
const confirm = () => fireEvent.click(screen.getByRole('button', { name: /Es la edad del paciente/ }));
const slot = (context: Record<string, string>) => ({ adultPlanDrafts: { x: { context, review: { ok: true }, version: 1 } } });

describe.each(['language', 'text'] as const)('a change of %s', kind => {
  it('withdraws the confirmed age of the plan and does not revive it', async () => {
    await start();
    expect(facts.values.age).toBeUndefined();
    confirm();
    expect(facts.values.age).toBe('70');
    patch(slot({ age: '70', phenotype: 'shock' }));
    await change[kind]();
    expect(facts.values.age).toBeUndefined();
    expect(api.draft.planFactReceipts).toEqual([]);
    expect(api.draft.adultPlanDrafts.x).toMatchObject({ context: { age: '', phenotype: 'shock' }, review: null });
    await act(async () => { await i18n.changeLanguage('es'); });
    expect(facts.values.age).toBeUndefined();
  });

  it('keeps an age typed by hand in the plan', async () => {
    await start();
    confirm();
    patch(slot({ age: '75' }));
    await change[kind]();
    expect(api.draft.adultPlanDrafts.x).toMatchObject({ context: { age: '75' } });
  });

  it.each(['text', 'fast'] as const)('empties the age that the note took from the text (%s)', async source => {
    await start();
    patch({ age: '70' });
    patch({ ageFromText: source });
    patch(slot({ age: '70' }));
    await change[kind]();
    // The age confirmed in FAST belongs to its own request, not to the text of the note.
    const stays = kind === 'text' && source === 'fast';
    expect(api.draft.age).toBe(stays ? '70' : '');
    expect(api.draft.ageFromText ?? null).toBe(stays ? 'fast' : null);
    expect((api.draft.adultPlanDrafts.x!.context as { age: string }).age).toBe(stays ? '70' : '');
  });

  it('keeps the age typed by hand in the note, also over one taken from the text', async () => {
    await start();
    patch({ age: '70', ageFromText: 'text' });
    patch({ age: '7' });
    patch({ age: '70' });
    await change[kind]();
    expect(api.draft.age).toBe('70');
  });
});

it('withdraws the age confirmed in the clinical history when the language changes', async () => {
  await start();
  const source = { id: 's', docId: 'd', order: 1, text: 'Paciente de 70 años.' };
  const pending = reconcile([source]).age;
  const receipt = { field: 'age' as const, value: '70', fingerprint: pending.fingerprint, numericSourceFingerprint: pending.numericSourceFingerprint! };
  patch({ hcLibre: { ...api.draft.hcLibre, receipts: [receipt] } });
  await change.language();
  expect(api.draft.hcLibre.receipts).toEqual([]);
});
