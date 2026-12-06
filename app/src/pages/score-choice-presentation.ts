import type { ScoreField } from '../lib/clinicalScoresApi';
import type { Field } from '../lib/score-document';
import { nihssHelpFor, nihssOptionDescription } from './nihss-assessment';

export function visibleScoreOptions(options: ScoreField['options']) {
  const seen = new Set<string>();
  return options?.filter(option => {
    const value = JSON.stringify(option.value);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  }) ?? [];
}

// The RCP source is already linked in the NEWS2 form. The canonical calculation still
// requires explicit clinician authorization for confirmed hypercapnic respiratory failure.
export function news2SpO2ScaleLabel(scoreId: string, key: string, value: number | string | boolean) {
  if (scoreId !== 'news2' || key !== 'spo2_scale') return undefined;
  if (value === 1) return '1 · Escala habitual';
  if (value === 2) return '2 · Insuficiencia respiratoria hipercápnica confirmada y autorización clínica';
  return undefined;
}

// A document copied from the form carries the label shown on screen; accept it besides the canonical label.
export function withPresentedOptionLabels(scoreId: string, fields: Field[]): Field[] {
  return fields.map(field => field.options ? { ...field, options: field.options.map(option => {
    const help = nihssHelpFor(scoreId, field.key);
    const shown = news2SpO2ScaleLabel(scoreId, field.key, option.value) ?? (help && nihssOptionDescription(help, option.value));
    return shown ? { ...option, aliases: [...(option.aliases ?? []), shown] } : option;
  }) } : field);
}
