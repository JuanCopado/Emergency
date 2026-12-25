/**
 * Order of the calculator cautions by moment of use (owner decision 2026-12-25). Presentation only: the texts stay in drugs.json.
 * Each entry is a fragment of the English master that identifies one caution. Only drugs listed here are grouped.
 */
export const CAUTION_GROUPS = ['before', 'limits', 'during', 'after', 'excipients'] as const;
export type CautionGroup = (typeof CAUTION_GROUPS)[number];
/** Groups shown before the inputs; the others follow the result. */
export const GROUPS_BEFORE_INPUTS: readonly CautionGroup[] = ['before', 'limits'];

export const CAUTION_FRAGMENTS: Readonly<Record<string, Readonly<Record<CautionGroup, readonly string[]>>>> = {
  levosimendan: {
    before: [
      'dilute before administration', 'under 18 years', 'Loading dose: the 2026 ESC heart-failure guidelines', 'use with caution in mild-moderate renal impairment',
      'a fall in systolic and diastolic blood pressure', 'correct severe hypovolemia', 'ongoing coronary ischemia', 'hemoglobin and hematocrit may fall',
    ],
    limits: [
      'hospital use only', 'intravenous route only', 'has not been studied in cardiogenic shock', 'experience with repeated administration is limited',
      'awaiting heart transplantation', 'no information is available on use in',
    ],
    during: ['during treatment, monitor ECG', 'assess the response with the loading dose', 'may be raised to 0.2 micrograms/kg/min'],
    after: ['Active metabolites peak', 'non-invasive monitoring for at least 4-5 days', 'effects generally last 7-10 days'],
    excipients: ['of ethanol'],
  },
};

export interface GroupedCautions { group: CautionGroup; cautions: string[] }

/** Null when the drug keeps its single list. A caution without a group goes first ('before'): it is never dropped. */
export function groupCautions(drugId: string, cautions: readonly string[]): GroupedCautions[] | null {
  const fragments = Object.hasOwn(CAUTION_FRAGMENTS, drugId) ? CAUTION_FRAGMENTS[drugId] : undefined;
  if (!fragments) return null;
  const groupOf = (text: string) => CAUTION_GROUPS.find((g) => fragments[g].some((x) => text.includes(x))) ?? 'before';
  return CAUTION_GROUPS.map((group) => ({ group, cautions: cautions.filter((c) => groupOf(c) === group) })).filter((g) => g.cautions.length > 0);
}
