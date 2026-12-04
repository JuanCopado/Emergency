import type { ScoreField } from '../lib/clinicalScoresApi';

export function visibleScoreOptions(options: ScoreField['options']) {
  const seen = new Set<string>();
  return options?.filter(option => {
    // A string alias accepted by the engine (e.g. "untestable" for "nt") stays valid but is not offered twice.
    if (option.alias_of !== undefined) return false;
    const value = JSON.stringify(option.value);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  }) ?? [];
}

export { ageFromEntry, dropIncompatible, eligibleOptions } from '../lib/scoreAgeOptions';

// The RCP source is already linked in the NEWS2 form. The canonical calculation still
// requires explicit clinician authorization for confirmed hypercapnic respiratory failure.
export function news2SpO2ScaleLabel(scoreId: string, key: string, value: number | string | boolean) {
  if (scoreId !== 'news2' || key !== 'spo2_scale') return undefined;
  if (value === 1) return '1 · Escala habitual';
  if (value === 2) return '2 · Insuficiencia respiratoria hipercápnica confirmada y autorización clínica';
  return undefined;
}
