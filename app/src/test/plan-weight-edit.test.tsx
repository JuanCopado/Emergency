// A weight confirmed in the plan belongs to the text it was confirmed on. CLINICALLY_PENDING · NO_GO_CLINICAL_RELEASE · runtime_allowed=false.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ClinicalNoteDraftProvider, useClinicalNoteDraft, type Draft } from '../clinical-note/draft';
import { contextForPlan, episodePlanFacts } from '../treatment-plans/episodePlanFacts';

const factsOf = (draft: Draft) => episodePlanFacts({ ...draft, episodeId: draft.encounter, sourceRevision: draft.planFactSourceRevision, reconciliationReceipts: draft.planFactReceipts });
const weightOf = (draft: Draft) => contextForPlan({ weight: '' }, factsOf(draft)).weight;

describe('any edit of the note withdraws the weight confirmed in the plan', () => {
  it.each([
    ['the weight does not change', 'Peso 72 kg. TA 120/80', 'Peso 72 kg. TA 130/85'],
    ['only a word is added at the end', 'Peso 72 kg.', 'Peso 72 kg. Afebril.'],
    ['the weight changes', 'Peso 72 kg.', 'Peso 27 kg.'],
  ])('%s', (_, before, after) => {
    const { result } = renderHook(() => useClinicalNoteDraft(), { wrapper: ClinicalNoteDraftProvider });
    act(() => result.current.setDraft(d => ({ ...d, workspaceText: before })));
    const offered = factsOf(result.current.draft).reconciliation.weight!;
    expect(offered.candidate).toBe('72');
    expect(weightOf(result.current.draft)).toBe('');
    act(() => result.current.setDraft(d => ({ ...d, planFactReceipts: [{ field: 'weight', value: '72', fingerprint: offered.fingerprint, numericSourceFingerprint: offered.numericSourceFingerprint!, episodeId: d.encounter, sourceRevision: d.planFactSourceRevision }] })));
    expect(weightOf(result.current.draft)).toBe('72');
    act(() => result.current.setDraft(d => ({ ...d, workspaceText: after })));
    expect(result.current.draft.planFactReceipts).toEqual([]);
    expect(weightOf(result.current.draft)).toBe('');
    // Going back to the same text does not revive it.
    act(() => result.current.setDraft(d => ({ ...d, workspaceText: before })));
    expect(weightOf(result.current.draft)).toBe('');
  });
});
