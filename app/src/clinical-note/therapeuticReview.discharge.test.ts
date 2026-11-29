import { describe, expect, it } from 'vitest';
import { therapyContextSnapshot } from './therapeuticReview';
import type { ClinicalNotePayload, TherapyContext, TherapySelection } from './types';

const note = { privacy: { export_allowed: false }, assessment: {}, encounter: { chief_complaint: 'a' } } as unknown as ClinicalNotePayload;
const selection = { label: '', module_id: '' } as unknown as TherapySelection;
const context = { weight_kg: null, allergies_reviewed: false } as unknown as TherapyContext;

describe('therapy context snapshot and the discharge documents', () => {
  it('ignores discharge text written after the plan but not clinical content', () => {
    const base = therapyContextSnapshot(note, selection, context);
    const withDischarge = { ...note, discharge: { report: 'r', instructions: 'i', treatment: 't', follow_up: 'f', warning_signs: 'w' } } as ClinicalNotePayload;
    expect(therapyContextSnapshot(withDischarge, selection, context)).toBe(base);
    const changed = { ...note, encounter: { chief_complaint: 'b' } } as unknown as ClinicalNotePayload;
    expect(therapyContextSnapshot(changed, selection, context)).not.toBe(base);
  });
});
