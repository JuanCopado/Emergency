/**
 * Contract for an OPTIONAL local semantic model (not implemented, not validated, nothing downloaded or called here).
 * A model may only PROPOSE spans of the documents; `verifyProposals` accepts a span only when its quote exists verbatim at
 * that place, so the extractive, traceable guarantee of the engine holds for whatever sits behind this interface.
 * A model is adopted only if it shows a measurable advantage on the independent bank AND on the reserved set with zero
 * proposals that fail verification being displayed, zero values not present in a source and fully local execution.
 */
import { verifyProposals, type Proposal, type SourceDoc } from './engine';

export type SemanticProposer = {
  id: string; version: string;
  /** Must run entirely on this device. */
  local: true;
  propose(docs: readonly SourceDoc[], signal?: AbortSignal): Promise<Proposal[]>;
};

export type SemanticOutcome = {
  proposer: string; version: string; proposed: number;
  accepted: ReturnType<typeof verifyProposals>['accepted']; rejected: Proposal[];
  /** Rejected proposals are counted, never shown as findings. */
  rejectionRate: number;
};

export async function proposeAndVerify(docs: SourceDoc[], proposer: SemanticProposer, signal?: AbortSignal): Promise<SemanticOutcome> {
  const proposals = await proposer.propose(docs, signal);
  const { accepted, rejected } = verifyProposals(docs, proposals);
  return { proposer: proposer.id, version: proposer.version, proposed: proposals.length, accepted, rejected, rejectionRate: proposals.length ? rejected.length / proposals.length : 0 };
}
