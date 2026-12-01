/**
 * Explicit clinical reassessment: the physician records when the patient was re-examined, whether they improved,
 * stayed the same or worsened, and what was found. Nothing is inferred or suggested; each entry is the physician's own
 * and travels to the discharge report draft as a line the physician still reviews.
 */
export const REASSESSMENT_STATUSES = ['improved', 'unchanged', 'worse', 'pending'] as const;
export type ReassessmentStatus = (typeof REASSESSMENT_STATUSES)[number];
export type Reassessment = { id: string; time: string; status: ReassessmentStatus; note: string };
export const MAX_REASSESSMENTS = 20;
export const MAX_REASSESSMENT_NOTE = 600;

export type ReassessmentLabels = Record<ReassessmentStatus, string> & { noTime: string };

/** A valid entry has a known status and no more than the maximum note length; time is optional but must be HH:MM when present. */
export function validateReassessment(input: { time: string; status: string; note: string }): { ok: true; value: Omit<Reassessment, 'id'> } | { ok: false; reason: 'status' | 'time' | 'note' } {
  if (!(REASSESSMENT_STATUSES as readonly string[]).includes(input.status)) return { ok: false, reason: 'status' };
  const time = input.time.trim();
  if (time !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, reason: 'time' };
  const note = input.note.trim();
  if (note.length > MAX_REASSESSMENT_NOTE) return { ok: false, reason: 'note' };
  return { ok: true, value: { time, status: input.status as ReassessmentStatus, note } };
}

export function formatReassessmentLine(entry: Reassessment, labels: ReassessmentLabels): string {
  return [entry.time || labels.noTime, labels[entry.status], entry.note].filter(part => part !== '').join(' · ');
}

/** Latest entry decides the visible state; an empty list has none. */
export function latestReassessment(list: readonly Reassessment[]): Reassessment | null {
  return list.length > 0 ? list[list.length - 1] : null;
}
