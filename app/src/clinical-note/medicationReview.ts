/**
 * Read-only medication reconciliation of the clinician's OWN note fields (habitual medication, allergies, plan).
 * Reuses the existing integration engine (no new drug vocabulary, no dose advice): it only reports
 * - dose/status conflicts and allergy-vs-medication matches the engine already detects, and
 * - habitual drugs the plan never mentions (decision "continue / suspend" not documented).
 * Findings are prompts for the physician; nothing is written to the note.
 */
import { emptyState, integrate, makeDoc, upsertDoc, foldPos } from './integration/engine';

export type MedicationFindingCode = 'allergy_vs_med' | 'med_dose_discrepancy' | 'med_status_conflict' | 'med_habitual_and_suspended' | 'habitual_not_in_plan';
export type MedicationFinding = { code: MedicationFindingCode; severity: 'alert' | 'warn' | 'info'; drug: string; allergen: string };

const FLAGS: ReadonlySet<string> = new Set(['allergy_vs_med', 'med_dose_discrepancy', 'med_status_conflict', 'med_habitual_and_suspended']);

export function reviewNoteMedication(fields: { allergies: string; meds: string; plan: string }): MedicationFinding[] {
  const parts = [['Alergias', fields.allergies], ['Tratamiento habitual', fields.meds], ['Plan', fields.plan]]
    .filter(([, body]) => (body ?? '').trim()).map(([head, body]) => `${head}:\n${(body ?? '').trim()}`);
  if (!fields.meds.trim() || parts.length === 0) return [];
  const text = parts.join('\n');
  const note = integrate(upsertDoc(emptyState(), makeDoc({ id: 'note-fields', name: 'note', kind: 'paste', text, scope: 'current' })));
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
  const planText = foldPos(note.items.filter(item => item.section === 'plan').map(item => item.text).join('\n'));
  const habitual = note.items.filter(item => item.section === 'meds' && item.med?.status === 'habitual' && item.med.key);
  for (const item of habitual) {
    const key = item.med?.key ?? '';
    if (!planText.includes(foldPos(key)) && fields.plan.trim()) push({ code: 'habitual_not_in_plan', severity: 'info', drug: item.med?.drug || itemDrug(item.key) || key, allergen: '' });
  }
  const order = { alert: 0, warn: 1, info: 2 } as const;
  return findings.sort((a, b) => order[a.severity] - order[b.severity]);
}
