import type { ReconFieldState } from '../clinical-note/factReconciliation';
import type { FastResolution } from '../lib/fastResolver';
import { episodePlanFacts, type EpisodePlanFacts } from '../treatment-plans/episodePlanFacts';

// A weight (owner decision 22/12/2026) or an age (23/12/2026) read from the text is offered, never used by itself. These helpers return the
// figure offered and fail if it is already usable, so every table of readings also checks that contract.
export function offeredWeight(state: ReconFieldState): number | null {
  if (state.status === 'reconciled') throw new Error('confirmed, not offered');
  if (state.value !== null || state.calcAllowed) throw new Error(`the value ${state.value} is usable without confirmation`);
  return state.unconfirmed ? Number(state.candidate) : null;
}
export function offeredFastWeight(read: FastResolution): number | null {
  if (read.weightKg !== null) throw new Error(`the weight ${read.weightKg} is usable without confirmation`);
  return !read.ambiguities.includes('weight') && read.weightOptions.length === 1 ? Number(read.weightOptions[0]) : null;
}
/** The same episode after the clinician confirms the weight offered (or the fields named). */
export function confirmEpisodeWeight(source: Parameters<typeof episodePlanFacts>[0], value?: string): EpisodePlanFacts { return confirmEpisode(source, ['weight'], value); }
export function confirmEpisode(source: Parameters<typeof episodePlanFacts>[0], fields: ('weight' | 'age')[], value?: string): EpisodePlanFacts {
  const episode = { episodeId: 'synthetic', sourceRevision: 1, ...source };
  const offered = episodePlanFacts(episode);
  return episodePlanFacts({ ...episode, reconciliationReceipts: [...(episode.reconciliationReceipts ?? []), ...fields.map(field => {
    const state = offered.reconciliation[field];
    if (!state) throw new Error(`no ${field} is offered`);
    if (offered.values[field] !== undefined) throw new Error(`the ${field} is usable without confirmation`);
    return { field, value: value ?? state.candidate!, fingerprint: state.fingerprint,
      ...(state.numericSourceFingerprint ? { numericSourceFingerprint: state.numericSourceFingerprint } : {}), episodeId: episode.episodeId!, sourceRevision: episode.sourceRevision! };
  })] });
}
