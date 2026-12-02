/**
 * Professional discharge report draft assembled only from data the physician already entered and reviewed.
 * Nothing is generated: each block is the physician's own text under a heading. Episode treatment is shown as
 * episode treatment (never as discharge treatment) and only when its therapeutic review is valid.
 */
export type DischargeDraftSource = {
  chief: string; hpi: string; pmh: string; allergies: string; chronicMedications: string; exam: string; problems: string;
  episodeTreatment: { title: string; text: string }[];
  /** Destination and follow-up of the validated plan, kept apart from episode treatment. */
  planDisposition?: string;
  /** Reviewed TESTS results that are current for the note, one line each (calculator, value, unit). */
  reviewedTests?: string[];
  /** The physician's own reassessment records of this episode, one line each (time, course, findings). */
  reassessments?: string[];
};
export type DischargeDraftLabels = {
  chief: string; hpi: string; pmh: string; allergies: string; chronicMedications: string; exam: string; problems: string; episodeTreatment: string; planDisposition?: string; reviewedTests?: string; reassessments?: string;
};

export function buildDischargeReportDraft(source: DischargeDraftSource, labels: DischargeDraftLabels): string {
  const block = (title: string, text: string) => (text.trim() ? `${title}\n${text.trim()}` : '');
  const episode = source.episodeTreatment.filter(item => item.text.trim()).map(item => `${item.title}: ${item.text.trim()}`).join('\n');
  return [
    block(labels.chief, source.chief), block(labels.hpi, source.hpi), block(labels.pmh, source.pmh),
    block(labels.allergies, source.allergies), block(labels.chronicMedications, source.chronicMedications),
    block(labels.exam, source.exam), block(labels.problems, source.problems), block(labels.episodeTreatment, episode),
    block(labels.planDisposition ?? '', source.planDisposition ?? ''),
    block(labels.reviewedTests ?? '', (source.reviewedTests ?? []).filter(line => line.trim()).join('\n')),
    block(labels.reassessments ?? '', (source.reassessments ?? []).filter(line => line.trim()).join('\n')),
  ].filter(Boolean).join('\n\n');
}
