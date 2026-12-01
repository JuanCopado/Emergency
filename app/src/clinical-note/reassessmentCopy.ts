import { useTranslation } from 'react-i18next';
import copy from './reassessment.locales.json';
import type { ReassessmentLabels } from './reassessment';

export type ReassessmentCopy = (typeof copy)['en'];
export function useReassessmentCopy(): ReassessmentCopy {
  const { i18n } = useTranslation();
  return (copy as Record<string, ReassessmentCopy>)[i18n.resolvedLanguage ?? 'en'] ?? copy.en;
}
export const reassessmentLabels = (c: ReassessmentCopy): ReassessmentLabels => ({ improved: c.improved, unchanged: c.unchanged, worse: c.worse, pending: c.pending, noTime: c.noTime });
