import type { ReconFieldState } from '../clinical-note/factReconciliation';
import type { FastResolution } from '../lib/fastResolver';
import { episodePlanFacts, type EpisodePlanFacts } from '../treatment-plans/episodePlanFacts';

// A weight read from the text is offered, never used by itself (owner decision 22/12/2026). These helpers return the
// figure offered and fail if it is already usable, so every table of readings also checks that contract.
export function offeredWeight(state: ReconFieldState): number | null {
  if (state.status === 'reconciled') throw new Error('confirmed, not offered');
  if (state.value !== null || state.calcAllowed) throw new Error(`the weight ${state.value} is usable without confirmation`);
  return state.unconfirmed ? Number(state.candidate) : null;
}
export function offeredFastWeight(read: FastResolution): number | null {
  if (read.weightKg !== null) throw new Error(`the weight ${read.weightKg} is usable without confirmation`);
  return !read.ambiguities.includes('weight') && read.weightOptions.length === 1 ? Number(read.weightOptions[0]) : null;
}
/** The same episode after the clinician confirms the weight offered. */
export function confirmEpisodeWeight(source: Parameters<typeof episodePlanFacts>[0], value?: string): EpisodePlanFacts {
  const episode = { episodeId: 'synthetic', sourceRevision: 1, ...source };
  const state = episodePlanFacts(episode).reconciliation.weight;
  if (!state) throw new Error('no weight is offered');
  return episodePlanFacts({ ...episode, reconciliationReceipts: [...(episode.reconciliationReceipts ?? []), { field: 'weight', value: value ?? state.candidate!, fingerprint: state.fingerprint,
    ...(state.numericSourceFingerprint ? { numericSourceFingerprint: state.numericSourceFingerprint } : {}), episodeId: episode.episodeId!, sourceRevision: episode.sourceRevision! }] });
}
