/**
 * Read-only medication reconciliation of the clinician's OWN note fields (habitual medication, allergies, plan).
 * Reuses the existing integration engine (no new drug vocabulary, no dose advice): it only reports
 * - dose/status conflicts and allergy-vs-medication matches the engine already detects, and
 * - habitual drug names not found in the effective plan (a literal text check, not a decision check).
 * Findings are prompts for the physician; nothing is written to the note.
 */
import { emptyState, integrate, makeDoc, upsertDoc, foldPos } from './integration/engine';

export type MedicationFindingCode = 'allergy_vs_med' | 'med_dose_discrepancy' | 'med_status_conflict' | 'med_habitual_and_suspended' | 'habitual_not_in_plan';
export type MedicationFinding = { code: MedicationFindingCode; severity: 'alert' | 'warn' | 'info'; drug: string; allergen: string };

const FLAGS: ReadonlySet<string> = new Set(['allergy_vs_med', 'med_dose_discrepancy', 'med_status_conflict', 'med_habitual_and_suspended']);

function mentionsDrug(text: string, key: string): boolean {
  // Keep literal matching for scripts without word spaces; Latin suffixes are distinct names.
  if (!/\p{Script=Latin}/u.test(key)) return text.includes(foldPos(key));
  const escaped = foldPos(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(String.raw`(?:^|[^\p{Script=Latin}])${escaped}(?=$|[^\p{Script=Latin}])`, 'u').test(text);
}

export function reviewNoteMedication(fields: { allergies: string; meds: string; plan: string }): MedicationFinding[] {
  const history = [['Alergias', fields.allergies], ['Tratamiento habitual', fields.meds]]
    .filter(([, body]) => (body ?? '').trim()).map(([head, body]) => `${head}:\n${(body ?? '').trim()}`);
  const plan = fields.plan.trim();
  if (!fields.meds.trim() && !plan) return [];
  const planPrefix = history.length ? `${history.join('\n')}\n` : '';
  const doc = makeDoc({ id: 'note-fields', name: 'note', kind: 'paste', text: plan ? planPrefix + plan : history.join('\n'), scope: 'current' });
  const note = integrate(upsertDoc(emptyState(), doc), { effectivePlan: plan ? { docId: doc.id, start: planPrefix.length } : undefined });
  const itemDrug = (key: string) => note.items.find(item => item.key === key)?.med?.drug ?? '';
  const findings: MedicationFinding[] = [];
  const seen = new Set<string>();
  const push = (finding: MedicationFinding) => {
    const id = `${finding.code}|${foldPos(finding.drug)}|${foldPos(finding.allergen)}`;
    if (!seen.has(id)) { seen.add(id); findings.push(finding); }
  };
  for (const flag of note.flags) {
    if (!FLAGS.has(flag.code)) continue;
    push({ code: flag.code as MedicationFindingCode, severity: flag.severity, drug: flag.params.drug ?? '', allergen: flag.params.allergen ?? '' });
  }
  // The caller already selects the effective plan. Embedded headings must not hide its text.
  const planText = foldPos(plan);
  const habitual = note.items.filter(item => item.section === 'meds' && item.med?.status === 'habitual' && item.med.key);
  for (const item of habitual) {
    const key = item.med?.key ?? '';
    if (plan && !mentionsDrug(planText, key)) push({ code: 'habitual_not_in_plan', severity: 'info', drug: item.med?.drug || itemDrug(item.key) || key, allergen: '' });
  }
  const order = { alert: 0, warn: 1, info: 2 } as const;
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}
