import { useMemo } from 'react';
import { useClinicalUi } from '../i18n/useClinicalUi';
import { reviewNoteMedication, type MedicationFinding } from './medicationReview';

type Props = { allergies: string; meds: string; plan: string };

/** Read-only prompts about the physician's own medication, allergy and plan text. Writes nothing. */
export default function MedicationReviewCard({ allergies, meds, plan }: Props) {
  const ui = useClinicalUi();
  const findings = useMemo(() => reviewNoteMedication({ allergies, meds, plan }), [allergies, meds, plan]);
  if (findings.length === 0) return null;
  const message = (finding: MedicationFinding) => {
    const vars = { drug: finding.drug, allergen: finding.allergen };
    switch (finding.code) {
      case 'allergy_vs_med': return ui('«{{drug}}» coincide con la alergia a «{{allergen}}». Verifíquelo.', vars);
      case 'med_dose_discrepancy': return ui('«{{drug}}»: dosis o pauta habitual distinta en la nota.', vars);
      case 'med_status_conflict': return ui('«{{drug}}»: la nota no permite fijar el estado actual. Decida usted.', vars);
      case 'med_habitual_and_suspended': return ui('«{{drug}}» figura como habitual y como suspendido. Confirme el estado actual.', vars);
      default: return ui('«{{drug}}» figura en la medicación habitual; no se ha encontrado una mención en el plan.', vars);
    }
  };
  return <section className="rounded-2xl border border-border bg-surface p-4" aria-label={ui('Revisión de medicación habitual frente al plan')} data-testid="medication-review">
    <h2 className="text-lg font-bold">{ui('Revisión de medicación habitual frente al plan')}</h2>
    <ul className="mt-2 space-y-1 text-sm">
      {findings.map(finding => <li key={`${finding.code}|${finding.drug}|${finding.allergen}`} data-severity={finding.severity} className={finding.severity === 'alert' ? 'font-semibold' : ''}>{message(finding)}</li>)}
    </ul>
    <p className="mt-2 text-xs text-muted">{ui('Lectura de su propio texto; no modifica la nota ni sustituye su juicio clínico.')}</p>
  </section>;
}
